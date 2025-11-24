#!/usr/bin/env python3
import sys
import os
import subprocess
import logging
import argparse
import time

# Adjust path to import common module
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(project_root)
from common.defectdojo_importer import import_scan

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# --- Metasploit Interaction Function ---

def export_metasploit_data(msfconsole_path, output_path, workspace=None):
    """Uses msfconsole to export workspace data to XML."""
    # Construct the msfconsole command
    # db_export requires a running database connection within msfconsole
    # Assumes msfconsole is configured to connect to the DB automatically or the user runs it in an env where it connects.
    command_list = [
        msfconsole_path,
        "-q", # Quiet startup
        "-x" # Execute commands and exit
    ]

    msf_commands = []
    if workspace:
        msf_commands.append(f"workspace -s {workspace}") # Switch to specified workspace
    msf_commands.append(f"db_export -f xml -a \\"{output_path}\\"") # Export in XML format
    msf_commands.append("exit")

    command_list.append(";".join(msf_commands))

    command_str = " ".join(command_list)
    logging.info(f"Executing Metasploit command: msfconsole -q -x '...commands...';exit" (Commands hidden for security)")
    logging.debug(f"Full command string (DEBUG): {command_str}")

    try:
        # Run the command. Requires msfconsole to be in PATH or full path provided.
        # Timeout might be needed for long exports.
        result = subprocess.run(command_str, shell=True, capture_output=True, text=True, timeout=300) # 5 min timeout

        if result.stdout:
            logging.info(f"Metasploit STDOUT:\n{result.stdout}")
        if result.stderr:
            # msfconsole often prints non-error info to stderr
            logging.info(f"Metasploit STDERR:\n{result.stderr}") # Log as info unless we know it's an error

        # Check if the output file was created
        if os.path.exists(output_path) and os.path.getsize(output_path) > 0:
            logging.info(f"Metasploit XML export created successfully at: {output_path}")
            return True
        else:
            logging.error(f"Metasploit export failed. Output file not found or empty at: {output_path}")
            logging.error(f"Return code: {result.returncode}")
            return False

    except subprocess.TimeoutExpired:
        logging.error(f"Metasploit command timed out after 300 seconds.")
        return False
    except FileNotFoundError:
        logging.error(f"msfconsole executable not found at path: {msfconsole_path}. Please install Metasploit and ensure the path is correct.")
        return False
    except Exception as e:
        logging.error(f"An error occurred while running msfconsole: {e}")
        return False

# --- Main Execution Logic ---

def main():
    parser = argparse.ArgumentParser(description="Export Metasploit data and import to DefectDojo.")

    # Metasploit Args
    parser.add_argument("--msfconsole-path", default="msfconsole", help="Path to msfconsole executable.")
    parser.add_argument("--workspace", help="Metasploit workspace name to export (optional, defaults to current).")

    # DefectDojo Args
    parser.add_argument("--dd-url", required=True, help="DefectDojo URL.")
    parser.add_argument("--dd-api-key", required=True, help="DefectDojo API Key.")
    parser.add_argument("--dd-product", required=True, help="DefectDojo Product Name.")
    parser.add_argument("--dd-engagement", required=True, help="DefectDojo Engagement Name.")
    parser.add_argument("--dd-scan-type", default="Metasploit Scan", help="DefectDojo Scan Type.")

    # Other Args
    parser.add_argument("--output-dir", default="/tmp", help="Directory to save the Metasploit XML export.")

    args = parser.parse_args()

    # --- Export Metasploit Data ---
    timestamp = time.strftime("%Y%m%d%H%M%S")
    workspace_name = args.workspace if args.workspace else "default"
    report_filename = f"metasploit_export_{workspace_name}_{timestamp}.xml"
    report_filepath = os.path.join(args.output_dir, report_filename)

    export_success = export_metasploit_data(
        args.msfconsole_path,
        report_filepath,
        args.workspace
    )

    if not export_success:
        logging.error(f"Metasploit data export failed. Exiting.")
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
        logging.info("Successfully imported Metasploit data to DefectDojo.")
        # Optional: Clean up the downloaded report file
        # os.remove(report_filepath)
    else:
        logging.error("Failed to import Metasploit data to DefectDojo.")
        sys.exit(1)

    logging.info("Metasploit export and import process finished successfully.")
    sys.exit(0)

if __name__ == "__main__":
    main()

