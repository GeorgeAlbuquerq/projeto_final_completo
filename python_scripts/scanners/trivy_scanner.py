#!/usr/bin/env python3
import sys
import os
import subprocess
import logging
import argparse
import json
import time

# Adjust path to import common module
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(project_root)
from common.defectdojo_importer import import_scan

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# --- Trivy Execution Function ---

def run_trivy_scan(target_type, target, output_path, trivy_path="trivy", severity="UNKNOWN,LOW,MEDIUM,HIGH,CRITICAL", vuln_type="os,library", ignore_unfixed=False, extra_args=""):
    """Runs Trivy scan and saves the report as JSON."""
    # Basic command structure
    command = [
        trivy_path,
        target_type, # e.g., image, fs, repo
        "--format", "json",
        "--output", output_path,
        "--severity", severity,
        "--vuln-type", vuln_type,
    ]

    if ignore_unfixed:
        command.append("--ignore-unfixed")

    # Add extra arguments if provided
    if extra_args:
        command.extend(extra_args.split())

    command.append(target) # Target must be the last argument for trivy

    logging.info(f"Running Trivy command: {' '.join(command)}")
    try:
        # Set environment variables if needed (e.g., for private registries)
        # env = os.environ.copy()
        # env["TRIVY_USERNAME"] = "user"
        # env["TRIVY_PASSWORD"] = "pass"
        result = subprocess.run(command, capture_output=True, text=True, check=False) # check=False to handle non-zero exit codes from Trivy

        if result.stderr:
            logging.warning(f"Trivy STDERR:\n{result.stderr}")

        if result.returncode != 0:
            logging.warning(f"Trivy exited with non-zero status code: {result.returncode}")
            # Check if the output file was still created (Trivy might find vulns and exit non-zero)
            if not os.path.exists(output_path) or os.path.getsize(output_path) == 0:
                 logging.error("Trivy scan failed and produced no output file.")
                 return False
            else:
                logging.warning("Trivy exited non-zero, but an output file was generated. Proceeding with import.")
                return True # Proceed even with non-zero exit if file exists
        else:
            logging.info("Trivy scan completed successfully.")
            return True

    except FileNotFoundError:
        logging.error(f"Trivy executable not found at path: {trivy_path}. Please install Trivy and ensure the path is correct.")
        return False
    except Exception as e:
        logging.error(f"An error occurred while running Trivy: {e}")
        return False

# --- Main Execution Logic ---

def main():
    parser = argparse.ArgumentParser(description="Run Trivy scan and import results to DefectDojo.")

    # Trivy Args
    parser.add_argument("target_type", choices=["image", "fs", "repo"], help="Type of target to scan (image, fs, repo).")
    parser.add_argument("target", help="Target identifier (e.g., image name, filesystem path, repository URL).")
    parser.add_argument("--trivy-path", default="trivy", help="Path to Trivy executable.")
    parser.add_argument("--severity", default="UNKNOWN,LOW,MEDIUM,HIGH,CRITICAL", help="Comma-separated list of severities to report.")
    parser.add_argument("--vuln-type", default="os,library", help="Comma-separated list of vulnerability types (os, library).")
    parser.add_argument("--ignore-unfixed", action="store_true", help="Ignore vulnerabilities that are not fixed yet.")
    parser.add_argument("--extra-args", default="", help="Additional arguments to pass to Trivy CLI (e.g., '--skip-dirs /path/to/skip --ignorefile .trivyignore').")

    # DefectDojo Args
    parser.add_argument("--dd-url", required=True, help="DefectDojo URL.")
    parser.add_argument("--dd-api-key", required=True, help="DefectDojo API Key.")
    parser.add_argument("--dd-product", required=True, help="DefectDojo Product Name.")
    parser.add_argument("--dd-engagement", required=True, help="DefectDojo Engagement Name.")
    parser.add_argument("--dd-scan-type", default="Trivy Scan", help="DefectDojo Scan Type.")

    # Other Args
    parser.add_argument("--output-dir", default="/tmp", help="Directory to save the Trivy JSON report.")

    args = parser.parse_args()

    # --- Run Trivy Scan ---
    timestamp = time.strftime("%Y%m%d%H%M%S")
    # Sanitize target for filename
    safe_target_name = args.target.replace("/", "_").replace(":", "_")
    report_filename = f"trivy_report_{safe_target_name}_{timestamp}.json"
    report_filepath = os.path.join(args.output_dir, report_filename)

    scan_success = run_trivy_scan(
        args.target_type,
        args.target,
        report_filepath,
        args.trivy_path,
        args.severity,
        args.vuln_type,
        args.ignore_unfixed,
        args.extra_args
    )

    if not scan_success:
        logging.error(f"Trivy scan failed or produced no output at {report_filepath}. Exiting.")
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
        logging.info("Successfully imported Trivy report to DefectDojo.")
        # Optional: Clean up the downloaded report file
        # os.remove(report_filepath)
    else:
        logging.error("Failed to import Trivy report to DefectDojo.")
        sys.exit(1)

    logging.info("Trivy scan and import process finished successfully.")
    sys.exit(0)

if __name__ == "__main__":
    main()

