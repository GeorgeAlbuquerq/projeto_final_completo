#!/usr/bin/env python3
import sys
import os
import subprocess
import logging
import time
import argparse
import uuid

# Adjust path to import common module
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(project_root)
from common.defectdojo_importer import import_scan

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# --- GVM Interaction Functions (using gvm-cli) ---

def run_gvm_command(gvm_cli_path, connection_string, command):
    """Runs a gvm-cli command and returns the output."""
    full_command = f"{gvm_cli_path}" -c "{connection_string}" {command}"
    logging.info(f"Executing GVM command: {command}") # Don't log the full command with credentials
    try:
        # Use shell=True carefully. Ensure inputs are controlled.
        # Consider alternative ways if security is paramount.
        result = subprocess.run(full_command, shell=True, capture_output=True, text=True, check=True)
        logging.debug(f"GVM command output: {result.stdout[:500]}...") # Log truncated output
        return result.stdout
    except subprocess.CalledProcessError as e:
        logging.error(f"Error executing GVM command: {command}")
        logging.error(f"Return code: {e.returncode}")
        logging.error(f"Stderr: {e.stderr}")
        logging.error(f"Stdout: {e.stdout}")
        return None
    except FileNotFoundError:
        logging.error(f"gvm-cli not found at path: {gvm_cli_path}. Please install gvm-tools and ensure the path is correct.")
        return None

def create_and_run_task(gvm_cli_path, connection_string, target_id, scanner_id, config_id, task_name):
    """Creates and starts a new scan task in GVM."""
    command = f"xml '<create_task><name>{task_name}</name><target id="{target_id}"/><scanner id="{scanner_id}"/><config id="{config_id}"/></create_task>""
    output = run_gvm_command(gvm_cli_path, connection_string, command)
    if not output or 'status=\

"201"" not in output:
        logging.error(f"Failed to create task 
Output: {output}")
        return None

    # Extract task ID (simple parsing, might need refinement)
    try:
        task_id = output.split(" id="")[1].split("">")[0].strip(""")
        logging.info(f"Task created successfully with ID: {task_id}")
    except IndexError:
        logging.error(f"Could not parse task ID from output: {output}")
        return None

    # Start the task
    start_command = f"xml '<start_task task_id="{task_id}"/>""
    start_output = run_gvm_command(gvm_cli_path, connection_string, start_command)
    if not start_output or "status="202"" not in start_output:
        logging.error(f"Failed to start task {task_id}. Output: {start_output}")
        # Consider deleting the task here if needed
        return None

    logging.info(f"Task {task_id} started successfully.")
    return task_id

def get_task_status(gvm_cli_path, connection_string, task_id):
    """Gets the status of a GVM task."""
    command = f"xml '<get_tasks task_id="{task_id}"/>""
    output = run_gvm_command(gvm_cli_path, connection_string, command)
    if not output:
        return "Error"

    # Simple status parsing (needs refinement for robustness)
    try:
        if "<status>Done</status>" in output:
            return "Done"
        elif "<status>Running</status>" in output:
            return "Running"
        elif "<status>New</status>" in output:
            return "New"
        elif "<status>Requested</status>" in output:
            return "Requested"
        elif "<status>Stopped</status>" in output:
            return "Stopped"
        elif "<status>Failed</status>" in output:
            return "Failed"
        else:
            # Find status tag content
            status_start = output.find("<status>") + len("<status>")
            status_end = output.find("</status>", status_start)
            if status_start > -1 and status_end > -1:
                status = output[status_start:status_end]
                logging.warning(f"Unknown task status found: {status}")
                return status
            else:
                logging.warning(f"Could not parse status for task {task_id}. Output: {output[:200]}...")
                return "Unknown"
    except Exception as e:
        logging.error(f"Error parsing task status for {task_id}: {e}")
        return "Error"

def get_report_id_for_task(gvm_cli_path, connection_string, task_id):
    """Finds the report ID associated with a completed task."""
    # GVM often creates a report with the same name as the task
    # Or we can get it from the task details
    command = f"xml '<get_tasks task_id="{task_id}" details="1"/>""
    output = run_gvm_command(gvm_cli_path, connection_string, command)
    if not output:
        return None
    try:
        # Find the last report associated with the task
        report_tag = "<last_report>"
        report_start = output.rfind(report_tag)
        if report_start == -1:
            logging.warning(f"Could not find last_report tag for task {task_id}")
            return None

        id_attr = "<report id=""
        id_start = output.find(id_attr, report_start) + len(id_attr)
        id_end = output.find("">", id_start)
        if id_start > -1 and id_end > -1:
            report_id = output[id_start:id_end]
            logging.info(f"Found report ID: {report_id} for task {task_id}")
            return report_id
        else:
            logging.warning(f"Could not parse report ID from task details for task {task_id}")
            return None
    except Exception as e:
        logging.error(f"Error parsing report ID for task {task_id}: {e}")
        return None

def download_report(gvm_cli_path, connection_string, report_id, format_id, output_path):
    """Downloads a report in the specified format."""
    # Common format IDs (verify with your GVM version):
    # XML: c402cc3e-b531-11e1-9163-406186ea4fc5
    # PDF: c1645568-627a-11e3-a660-406186ea4fc5
    # HTML: 6c248850-1f62-11e1-a07c-406186ea4fc5
    # CSV Results: c15ad349-bd8d-4b1f-8810-3b7d581090a0
    command = f"xml '<get_reports report_id="{report_id}" format_id="{format_id}"/>""
    output = run_gvm_command(gvm_cli_path, connection_string, command)
    if not output:
        return False

    # Extract base64 encoded report content
    try:
        report_start = output.find("<report format="") # Find start of the report tag
        if report_start == -1:
             logging.error(f"Could not find start of report content tag for report {report_id}")
             return False
        content_start = output.find(">", report_start) + 1
        content_end = output.find("</report>", content_start)
        if content_start > 0 and content_end > -1:
            report_content_base64 = output[content_start:content_end].strip()
            import base64
            report_data = base64.b64decode(report_content_base64)
            with open(output_path, "wb") as f:
                f.write(report_data)
            logging.info(f"Report downloaded successfully to: {output_path}")
            return True
        else:
            logging.error(f"Could not extract report content for report {report_id}. Output: {output[:500]}...")
            return False
    except Exception as e:
        logging.error(f"Error decoding or saving report {report_id}: {e}")
        return False

# --- Main Execution Logic ---

def main():
    parser = argparse.ArgumentParser(description="Run OpenVAS/GVM scan and import results to DefectDojo.")

    # GVM Args
    parser.add_argument("--gvm-cli-path", required=True, help="Path to gvm-cli executable (e.g., /usr/local/bin/gvm-cli).")
    parser.add_argument("--gvm-conn", required=True, help="GVM connection string (e.g., 'tls://USER:PASS@HOST:PORT').")
    parser.add_argument("--target-id", required=True, help="GVM Target ID to scan.")
    parser.add_argument("--scanner-id", required=True, help="GVM Scanner ID to use.")
    parser.add_argument("--config-id", required=True, help="GVM Scan Config ID to use.")
    parser.add_argument("--task-name", default=f"DefectDojo_Scan_{uuid.uuid4()}", help="Name for the GVM scan task.")
    parser.add_argument("--report-format-id", default="c402cc3e-b531-11e1-9163-406186ea4fc5", help="GVM Report Format ID (default is XML).")

    # DefectDojo Args
    parser.add_argument("--dd-url", required=True, help="DefectDojo URL.")
    parser.add_argument("--dd-api-key", required=True, help="DefectDojo API Key.")
    parser.add_argument("--dd-product", required=True, help="DefectDojo Product Name.")
    parser.add_argument("--dd-engagement", required=True, help="DefectDojo Engagement Name.")
    parser.add_argument("--dd-scan-type", default="OpenVAS Scan", help="DefectDojo Scan Type.")

    # Other Args
    parser.add_argument("--output-dir", default="/tmp", help="Directory to save the downloaded report.")
    parser.add_argument("--poll-interval", type=int, default=60, help="Interval (seconds) to poll GVM task status.")
    parser.add_argument("--max-wait-time", type=int, default=7200, help="Maximum time (seconds) to wait for the scan to complete.")

    args = parser.parse_args()

    # --- Start Scan ---
    task_id = create_and_run_task(
        args.gvm_cli_path,
        args.gvm_conn,
        args.target_id,
        args.scanner_id,
        args.config_id,
        args.task_name
    )

    if not task_id:
        logging.error("Failed to start GVM scan task. Exiting.")
        sys.exit(1)

    # --- Monitor Scan ---
    start_time = time.time()
    while True:
        status = get_task_status(args.gvm_cli_path, args.gvm_conn, task_id)
        logging.info(f"Task {task_id} status: {status}")

        if status == "Done":
            logging.info(f"Scan task {task_id} completed.")
            break
        elif status in ["Stopped", "Failed", "Error"]:
            logging.error(f"Scan task {task_id} finished with status: {status}. Exiting.")
            sys.exit(1)
        elif time.time() - start_time > args.max_wait_time:
            logging.error(f"Scan task {task_id} exceeded max wait time ({args.max_wait_time}s). Exiting.")
            # Consider stopping the task in GVM here
            sys.exit(1)

        time.sleep(args.poll_interval)

    # --- Download Report ---
    report_id = get_report_id_for_task(args.gvm_cli_path, args.gvm_conn, task_id)
    if not report_id:
        logging.error(f"Could not find report ID for completed task {task_id}. Exiting.")
        sys.exit(1)

    report_filename = f"openvas_report_{task_id}_{report_id}.xml"
    report_filepath = os.path.join(args.output_dir, report_filename)

    download_success = download_report(
        args.gvm_cli_path,
        args.gvm_conn,
        report_id,
        args.report_format_id,
        report_filepath
    )

    if not download_success:
        logging.error(f"Failed to download report for task {task_id}. Exiting.")
        sys.exit(1)

    # --- Import to DefectDojo ---
    import_success = import_scan(
        args.dd_url,
        args.dd_api_key,
        args.dd_product,
        args.dd_engagement,
        args.dd_scan_type,
        report_filepath
    )

    if import_success:
        logging.info("Successfully imported OpenVAS report to DefectDojo.")
        # Optional: Clean up the downloaded report file
        # os.remove(report_filepath)
    else:
        logging.error("Failed to import OpenVAS report to DefectDojo.")
        sys.exit(1)

    logging.info("OpenVAS scan and import process finished successfully.")
    sys.exit(0)

if __name__ == "__main__":
    main()

