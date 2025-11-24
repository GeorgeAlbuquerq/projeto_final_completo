#!/usr/bin/env python3
import requests
import json
import time
import sys
import os
import argparse
import logging
from urllib.parse import urlparse

# Adjust path to import common module
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(project_root)
from common.defectdojo_importer import import_scan

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# --- ZAP API Interaction Functions ---

def zap_api_request(zap_url, apikey, component, action, params=None):
    """Sends a request to the ZAP API."""
    if params is None:
        params = {}
    params['apikey'] = apikey
    
    # Determine format based on expected response (JSON for most, XML/HTML for reports)
    api_format = 'json' # Default
    if component == 'core' and action == 'jsonreport':
        api_format = 'json' # Explicitly JSON for report
    elif component == 'core' and action in ['xmlreport', 'htmlreport']:
        api_format = action.replace('report', '') # xml or html

    api_endpoint = f"{zap_url.rstrip('/')}/{api_format}/{component}/action/{action}/"
    
    logging.debug(f"Sending ZAP API request to {api_endpoint} with params: {params}")
    
    try:
        # Use GET for view actions, POST for action actions (generally)
        # However, ZAP API often uses GET even for actions, specified by /action/ path
        response = requests.get(api_endpoint, params=params, verify=False) # Consider verify=True in production
        response.raise_for_status()

        # Handle different response types
        if api_format == 'json':
            try:
                return response.json()
            except json.JSONDecodeError:
                logging.error(f"Failed to decode JSON response from ZAP: {response.text[:200]}...")
                return None
        else: # xml, html
            return response.text # Return raw text for reports

    except requests.exceptions.RequestException as e:
        logging.error(f"Error requesting ZAP API ({api_endpoint}): {e}")
        return None
    except Exception as e:
        logging.error(f"An unexpected error occurred during ZAP API request: {e}")
        return None

def start_spider(zap_url, apikey, target_url, context_id=None, recurse=True, subtree_only=True):
    """Starts the ZAP spider."""
    logging.info(f"Starting ZAP Spider for target: {target_url}")
    params = {'url': target_url, 'recurse': str(recurse).lower()}
    if context_id:
        params['contextId'] = context_id
        # params['subtreeOnly'] = str(subtree_only).lower() # subtreeOnly seems less common now, context handles scope

    result = zap_api_request(zap_url, apikey, 'spider', 'scan', params)
    if result and 'scan' in result:
        scan_id = result['scan']
        logging.info(f"ZAP Spider started with ID: {scan_id}")
        return scan_id
    else:
        logging.error(f"Failed to start ZAP Spider. Response: {result}")
        return None

def start_active_scan(zap_url, apikey, target_url, context_id=None, recursive=True, policy=None):
    """Starts the ZAP active scanner."""
    logging.info(f"Starting ZAP Active Scan for target: {target_url}")
    params = {'url': target_url, 'recurse': str(recursive).lower()}
    if context_id:
        params['contextId'] = context_id
    if policy:
        params['scanPolicyName'] = policy

    result = zap_api_request(zap_url, apikey, 'ascan', 'scan', params)
    if result and 'scan' in result:
        scan_id = result['scan']
        logging.info(f"ZAP Active Scan started with ID: {scan_id}")
        return scan_id
    else:
        logging.error(f"Failed to start ZAP Active Scan. Response: {result}")
        return None

def wait_for_scan_completion(zap_url, apikey, scan_id, scan_type='spider', poll_interval=10, max_wait_time=3600):
    """Waits for a ZAP scan (spider or ascan) to complete."""
    component = scan_type.lower() # 'spider' or 'ascan'
    action = 'status'
    start_time = time.time()
    logging.info(f"Waiting for {scan_type} scan {scan_id} to complete...")
    while True:
        result = zap_api_request(zap_url, apikey, component, action, params={'scanId': scan_id})
        if result and 'status' in result:
            status_percent = int(result['status'])
            logging.info(f"{scan_type.capitalize()} scan {scan_id} progress: {status_percent}%")
            if status_percent >= 100:
                logging.info(f"{scan_type.capitalize()} scan {scan_id} completed.")
                return True
        else:
            logging.warning(f"Could not get status for {scan_type} scan {scan_id}. Response: {result}")
            # Consider failing if status cannot be retrieved after some retries

        if time.time() - start_time > max_wait_time:
            logging.error(f"{scan_type.capitalize()} scan {scan_id} exceeded max wait time ({max_wait_time}s). Aborting wait.")
            return False # Indicate timeout

        time.sleep(poll_interval)

def download_zap_report(zap_url, apikey, output_path, report_format='json'):
    """Downloads the ZAP report."""
    logging.info(f"Downloading ZAP report in {report_format} format...")
    component = 'core'
    action = f"{report_format}report" # jsonreport, xmlreport, htmlreport

    report_content = zap_api_request(zap_url, apikey, component, action)

    if report_content:
        try:
            # Determine write mode based on format
            write_mode = 'w' if report_format in ['json', 'xml', 'html'] else 'wb'
            encoding = 'utf-8' if write_mode == 'w' else None
            with open(output_path, write_mode, encoding=encoding) as f:
                if report_format == 'json' and isinstance(report_content, dict):
                    json.dump(report_content, f, indent=4)
                else:
                    f.write(report_content)
            logging.info(f"ZAP report downloaded successfully to: {output_path}")
            return True
        except IOError as e:
            logging.error(f"Failed to write ZAP report to {output_path}: {e}")
            return False
        except Exception as e:
            logging.error(f"An unexpected error occurred while saving the ZAP report: {e}")
            return False
    else:
        logging.error(f"Failed to download ZAP report (format: {report_format}). Received empty content.")
        return False

# --- Main Execution Logic ---

def main():
    parser = argparse.ArgumentParser(description="Run OWASP ZAP scan and import results to DefectDojo.")

    # ZAP Args
    parser.add_argument("--zap-url", required=True, help="ZAP API URL (e.g., http://localhost:8090).")
    parser.add_argument("--zap-api-key", required=True, help="ZAP API Key.")
    parser.add_argument("--target-url", required=True, help="Target URL to scan.")
    parser.add_argument("--context-id", help="ZAP Context ID to use for the scan.")
    parser.add_argument("--scan-policy", help="ZAP Active Scan Policy Name.")
    parser.add_argument("--run-spider", action='store_true', help="Run ZAP Spider before active scan.")
    parser.add_argument("--run-active-scan", action='store_true', help="Run ZAP Active Scan.")
    parser.add_argument("--report-format", default='json', choices=['json', 'xml', 'html'], help="Format for the ZAP report (default: json).")

    # DefectDojo Args
    parser.add_argument("--dd-url", required=True, help="DefectDojo URL.")
    parser.add_argument("--dd-api-key", required=True, help="DefectDojo API Key.")
    parser.add_argument("--dd-product", required=True, help="DefectDojo Product Name.")
    parser.add_argument("--dd-engagement", required=True, help="DefectDojo Engagement Name.")
    parser.add_argument("--dd-scan-type", default="ZAP Scan", help="DefectDojo Scan Type.")

    # Other Args
    parser.add_argument("--output-dir", default="/tmp", help="Directory to save the downloaded report.")
    parser.add_argument("--poll-interval", type=int, default=10, help="Interval (seconds) to poll ZAP scan status.")
    parser.add_argument("--max-wait-time", type=int, default=3600, help="Maximum time (seconds) to wait for each scan phase to complete.")

    args = parser.parse_args()

    if not args.run_spider and not args.run_active_scan:
        logging.error("No scan type selected. Use --run-spider and/or --run-active-scan.")
        sys.exit(1)

    # --- Run Spider (Optional) ---
    if args.run_spider:
        spider_id = start_spider(args.zap_url, args.zap_api_key, args.target_url, args.context_id)
        if not spider_id:
            logging.error("Failed to start ZAP Spider. Exiting.")
            sys.exit(1)
        spider_completed = wait_for_scan_completion(args.zap_url, args.zap_api_key, spider_id, 'spider', args.poll_interval, args.max_wait_time)
        if not spider_completed:
            logging.error("ZAP Spider did not complete within the time limit. Exiting.")
            sys.exit(1)
        logging.info("ZAP Spider finished.")

    # --- Run Active Scan (Optional) ---
    if args.run_active_scan:
        ascan_id = start_active_scan(args.zap_url, args.zap_api_key, args.target_url, args.context_id, policy=args.scan_policy)
        if not ascan_id:
            logging.error("Failed to start ZAP Active Scan. Exiting.")
            sys.exit(1)
        ascan_completed = wait_for_scan_completion(args.zap_url, args.zap_api_key, ascan_id, 'ascan', args.poll_interval, args.max_wait_time)
        if not ascan_completed:
            logging.error("ZAP Active Scan did not complete within the time limit. Exiting.")
            sys.exit(1)
        logging.info("ZAP Active Scan finished.")

    # --- Download Report ---
    # Generate a unique filename
    parsed_url = urlparse(args.target_url)
    safe_hostname = parsed_url.netloc.replace(":", "_")
    timestamp = time.strftime("%Y%m%d%H%M%S")
    report_filename = f"zap_report_{safe_hostname}_{timestamp}.{args.report_format}"
    report_filepath = os.path.join(args.output_dir, report_filename)

    download_success = download_zap_report(args.zap_url, args.zap_api_key, report_filepath, args.report_format)

    if not download_success:
        logging.error(f"Failed to download ZAP report. Exiting.")
        sys.exit(1)

    # --- Import to DefectDojo ---
    # Only import if the report format is JSON (preferred by DefectDojo)
    if args.report_format == 'json':
        import_success = import_scan(
            args.dd_url,
            args.dd_api_key,
            args.dd_product,
            args.dd_engagement,
            args.dd_scan_type,
            report_filepath
        )

        if import_success:
            logging.info("Successfully imported ZAP report to DefectDojo.")
            # Optional: Clean up the downloaded report file
            # os.remove(report_filepath)
        else:
            logging.error("Failed to import ZAP report to DefectDojo.")
            sys.exit(1)
    else:
        logging.warning(f"Report downloaded in {args.report_format} format to {report_filepath}. Import to DefectDojo requires JSON format.")

    logging.info("ZAP scan and import process finished successfully.")
    sys.exit(0)

if __name__ == "__main__":
    main()

