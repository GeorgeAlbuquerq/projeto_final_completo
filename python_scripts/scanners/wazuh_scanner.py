#!/usr/bin/env python3
import sys
import os
import requests
import json
import logging
import argparse
import time
import csv
from datetime import datetime

# Adjust path to import common module
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.append(project_root)
from common.defectdojo_importer import import_scan

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

# --- Wazuh API Interaction Functions ---

def get_wazuh_token(wazuh_url, user, password):
    """Authenticates with the Wazuh API and returns a token."""
    auth_url = f"{wazuh_url.rstrip('/')}/security/user/authenticate"
    logging.info(f"Attempting to authenticate with Wazuh API at {wazuh_url}")
    try:
        response = requests.post(auth_url, auth=(user, password), verify=False) # Consider verify=True in production
        response.raise_for_status()
        token = response.json()['data']['token']
        logging.info("Successfully obtained Wazuh API token.")
        return token
    except requests.exceptions.RequestException as e:
        logging.error(f"Error authenticating with Wazuh API: {e}")
        if hasattr(e, 'response') and e.response is not None:
            logging.error(f"Response status code: {e.response.status_code}")
            logging.error(f"Response content: {e.response.text}")
        return None
    except (KeyError, json.JSONDecodeError) as e:
        logging.error(f"Error parsing Wazuh authentication response: {e}")
        return None

def wazuh_api_request(wazuh_url, token, endpoint, params=None):
    """Makes an authenticated request to the Wazuh API."""
    if params is None:
        params = {}
    headers = {'Authorization': f'Bearer {token}'}
    full_url = f"{wazuh_url.rstrip('/')}{endpoint}"
    logging.debug(f"Requesting Wazuh API: {full_url} with params: {params}")
    try:
        response = requests.get(full_url, headers=headers, params=params, verify=False) # Consider verify=True
        response.raise_for_status()
        return response.json()
    except requests.exceptions.RequestException as e:
        logging.error(f"Error requesting Wazuh API ({endpoint}): {e}")
        if hasattr(e, 'response') and e.response is not None:
            logging.error(f"Response status code: {e.response.status_code}")
            logging.error(f"Response content: {e.response.text}")
        return None
    except json.JSONDecodeError as e:
        logging.error(f"Error parsing JSON response from Wazuh API ({endpoint}): {e}")
        return None

def get_agent_vulnerabilities(wazuh_url, token, agent_id="000", limit=500, offset=0, filters=None):
    """Gets vulnerability data for a specific agent or all agents."""
    # Endpoint depends on Wazuh version, adjust if necessary
    endpoint = f"/vulnerability/{agent_id}"
    params = {'limit': limit, 'offset': offset}
    if filters:
        params.update(filters) # e.g., {'status': 'active', 'severity': 'High'} etc.

    logging.info(f"Fetching vulnerabilities for agent(s): {agent_id} (Limit: {limit}, Offset: {offset})")
    return wazuh_api_request(wazuh_url, token, endpoint, params)

# --- Data Processing --- 

def format_vulnerabilities_for_defectdojo(vulnerabilities_data, output_path):
    """Formats Wazuh vulnerability data into a CSV suitable for DefectDojo Generic Import."""
    # DefectDojo Generic CSV Fields (adjust as needed):
    # Date, Title, CweId, Url, Severity, Description, Mitigation, Impact, References, Active, Verified, FalsePositive, Duplicate
    # We will map Wazuh fields to these where possible.
    
    header = ['Date', 'Title', 'CweId', 'Url', 'Severity', 'Description', 'Mitigation', 'Impact', 'References', 'Active', 'Verified', 'Status', 'Component Name', 'Component Version', 'Vulnerability Id']
    rows = []

    if not vulnerabilities_data or 'data' not in vulnerabilities_data or 'affected_items' not in vulnerabilities_data['data']:
        logging.warning("No vulnerability data found in Wazuh response.")
        return False

    today_date = datetime.now().strftime("%Y-%m-%d")

    for item in vulnerabilities_data['data']['affected_items']:
        # Basic Wazuh fields: name, severity, condition, published, updated, title, reference, rationale, cve, cvss3_score, package_name, package_version
        
        # Mapping (best effort)
        title = item.get('title', f"Wazuh Finding: {item.get('name', 'N/A')}")
        cve = item.get('cve')
        vulnerability_id = cve if cve else item.get('name') # Use CVE if available, else Wazuh vuln name
        severity = item.get('severity', 'Info').capitalize() # Map to Dojo severities if needed (e.g., Critical, High, Medium, Low, Info)
        description = f"**CVE:** {cve}\n**Rationale:** {item.get('rationale', 'N/A')}\n**Condition:** {item.get('condition', 'N/A')}\n**Published:** {item.get('published', 'N/A')}\n**Updated:** {item.get('updated', 'N/A')}"
        mitigation = "See references and vulnerability details." # Wazuh doesn't provide direct mitigation field usually
        impact = f"CVSSv3 Score: {item.get('cvss3_score', 'N/A')}" # Use CVSS score as impact indicator
        references = item.get('reference', 'N/A')
        active = 'true' if item.get('status', 'active').lower() == 'active' else 'false'
        verified = 'false' # Default unless logic is added
        status = item.get('status', 'active').capitalize() # Can map to Open, Closed etc.
        component_name = item.get('package_name', 'N/A')
        component_version = item.get('package_version', 'N/A')
        cwe = "" # Wazuh doesn't typically provide CWE
        url = "" # No specific URL from Wazuh vuln data

        rows.append([
            today_date,
            title,
            cwe,
            url,
            severity,
            description,
            mitigation,
            impact,
            references,
            active,
            verified,
            status,
            component_name,
            component_version,
            vulnerability_id
        ])

    try:
        with open(output_path, 'w', newline='', encoding='utf-8') as csvfile:
            writer = csv.writer(csvfile)
            writer.writerow(header)
            writer.writerows(rows)
        logging.info(f"Successfully formatted {len(rows)} vulnerabilities to CSV: {output_path}")
        return True
    except IOError as e:
        logging.error(f"Failed to write Wazuh vulnerabilities to CSV {output_path}: {e}")
        return False
    except Exception as e:
        logging.error(f"An unexpected error occurred during CSV writing: {e}")
        return False

# --- Main Execution Logic ---

def main():
    parser = argparse.ArgumentParser(description="Fetch Wazuh vulnerabilities and import to DefectDojo.")

    # Wazuh Args
    parser.add_argument("--wazuh-url", required=True, help="Wazuh API URL (e.g., https://localhost:55000).")
    parser.add_argument("--wazuh-user", required=True, help="Wazuh API User.")
    parser.add_argument("--wazuh-password", required=True, help="Wazuh API Password.")
    parser.add_argument("--agent-id", default="all", help="Wazuh Agent ID to fetch vulnerabilities for (e.g., 001, 002), or 'all' for all agents (can be slow).")
    # Add more filters if needed (e.g., --severity High,Critical)

    # DefectDojo Args
    parser.add_argument("--dd-url", required=True, help="DefectDojo URL.")
    parser.add_argument("--dd-api-key", required=True, help="DefectDojo API Key.")
    parser.add_argument("--dd-product", required=True, help="DefectDojo Product Name.")
    parser.add_argument("--dd-engagement", required=True, help="DefectDojo Engagement Name.")
    # Use Generic parser for CSV
    parser.add_argument("--dd-scan-type", default="Generic Findings Import", help="DefectDojo Scan Type (use 'Generic Findings Import' for CSV).") 

    # Other Args
    parser.add_argument("--output-dir", default="/tmp", help="Directory to save the intermediate CSV report.")
    parser.add_argument("--limit-per-agent", type=int, default=1000, help="Max vulnerabilities to fetch per agent per API call.")

    args = parser.parse_args()

    # --- Get Wazuh Token ---
    token = get_wazuh_token(args.wazuh_url, args.wazuh_user, args.wazuh_password)
    if not token:
        logging.error("Failed to get Wazuh token. Exiting.")
        sys.exit(1)

    # --- Fetch Vulnerabilities ---
    # Note: Fetching 'all' agents via /vulnerability/ endpoint might not work as expected
    # depending on Wazuh version. It might require iterating through agents.
    # For simplicity, we'll try the specified agent ID (or default 000 which often means manager/all in some contexts)
    agent_target = args.agent_id if args.agent_id != 'all' else '000' # Adjust if '000' isn't appropriate for 'all'
    
    # TODO: Implement pagination if fetching large numbers of vulns
    vulnerabilities = get_agent_vulnerabilities(args.wazuh_url, token, agent_id=agent_target, limit=args.limit_per_agent)

    if not vulnerabilities:
        logging.error(f"Failed to fetch vulnerabilities for agent(s) {agent_target}. Exiting.")
        sys.exit(1)

    # --- Format Data ---
    timestamp = time.strftime("%Y%m%d%H%M%S")
    report_filename = f"wazuh_vulns_{agent_target}_{timestamp}.csv"
    report_filepath = os.path.join(args.output_dir, report_filename)

    format_success = format_vulnerabilities_for_defectdojo(vulnerabilities, report_filepath)

    if not format_success:
        logging.error(f"Failed to format Wazuh data to CSV. Exiting.")
        sys.exit(1)
        
    if os.path.getsize(report_filepath) < 50: # Check if only header was written
        logging.warning(f"CSV report file seems empty (only header?). No vulnerabilities might have been found or processed for agent {agent_target}. Skipping DefectDojo import.")
        sys.exit(0)

    # --- Import to DefectDojo ---
    import_success = import_scan(
        args.dd_url,
        args.dd_api_key,
        args.dd_product,
        args.dd_engagement,
        args.dd_scan_type, # Use Generic Findings Import
        report_filepath
    )

    if import_success:
        logging.info("Successfully imported Wazuh vulnerability data to DefectDojo.")
        # Optional: Clean up the downloaded report file
        # os.remove(report_filepath)
    else:
        logging.error("Failed to import Wazuh data to DefectDojo.")
        sys.exit(1)

    logging.info("Wazuh vulnerability fetch and import process finished successfully.")
    sys.exit(0)

if __name__ == "__main__":
    main()

