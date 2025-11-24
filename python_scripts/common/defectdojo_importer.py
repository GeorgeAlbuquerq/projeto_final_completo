#!/usr/bin/env python3
import requests
import json
import os
import sys
import logging

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')

def import_scan(defectdojo_url, api_key, product_name, engagement_name, scan_type, file_path, auto_create_context=True):
    """Imports a scan report file into DefectDojo.

    Args:
        defectdojo_url (str): URL of the DefectDojo instance (e.g., http://localhost:8080).
        api_key (str): DefectDojo API v2 key.
        product_name (str): Name of the Product in DefectDojo.
        engagement_name (str): Name of the Engagement in DefectDojo.
        scan_type (str): Type of scan (e.g., 'OpenVAS Scan', 'ZAP Scan', 'Trivy Scan').
        file_path (str): Path to the scan report file.
        auto_create_context (bool): Automatically create Product/Engagement if they don't exist.

    Returns:
        bool: True if import was successful, False otherwise.
    """
    if not os.path.exists(file_path):
        logging.error(f"File not found: {file_path}")
        return False

    defectdojo_url = defectdojo_url.rstrip('/')
    import_url = f"{defectdojo_url}/api/v2/import-scan/"
    headers = {
        'Authorization': f'Token {api_key}',
    }

    files = {'file': open(file_path, 'rb')}
    data = {
        'scan_type': scan_type,
        'product_name': product_name,
        'engagement_name': engagement_name,
        'auto_create_context': str(auto_create_context).lower(), # API expects 'true' or 'false'
        # Add other parameters as needed, e.g.:
        # 'verified': 'false',
        # 'active': 'true',
        # 'minimum_severity': 'Info',
        # 'tags': 'automated,python_import'
    }

    try:
        logging.info(f"Importing {scan_type} report '{os.path.basename(file_path)}' for engagement '{engagement_name}' in product '{product_name}'...")
        response = requests.post(import_url, headers=headers, files=files, data=data, verify=False) # Consider adding verify=path_to_cert or verify=True in production
        response.raise_for_status()  # Raise an exception for bad status codes (4xx or 5xx)

        logging.info(f"Successfully imported scan. Response: {response.json()}")
        return True

    except requests.exceptions.RequestException as e:
        logging.error(f"Error importing scan to DefectDojo: {e}")
        if hasattr(e, 'response') and e.response is not None:
            logging.error(f"Response status code: {e.response.status_code}")
            logging.error(f"Response content: {e.response.text}")
        return False
    except Exception as e:
        logging.error(f"An unexpected error occurred during import: {e}")
        return False
    finally:
        if 'file' in files and files['file']:
            files['file'].close()

if __name__ == '__main__':
    # Example usage when run directly (for testing)
    # Requires environment variables or command line arguments
    # Example: python defectdojo_importer.py <url> <key> <product> <engagement> <scan_type> <file_path>
    if len(sys.argv) != 7:
        print("Usage: python defectdojo_importer.py <defectdojo_url> <api_key> <product_name> <engagement_name> <scan_type> <file_path>")
        sys.exit(1)

    url = sys.argv[1]
    key = sys.argv[2]
    prod = sys.argv[3]
    eng = sys.argv[4]
    scan = sys.argv[5]
    f_path = sys.argv[6]

    success = import_scan(url, key, prod, eng, scan, f_path)
    if success:
        print("Import successful.")
    else:
        print("Import failed.")
        sys.exit(1)

