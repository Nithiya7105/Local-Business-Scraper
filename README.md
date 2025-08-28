# Local Business Scraper Automation

This project provides an automation solution to collect and organize local business listings into **Google Sheets**.

It uses a **frontend (HTML + JavaScript)** for input and displaying results, and a **Google Apps Script backend** for storing structured data in Sheets.

---

## Database (Google Sheets)

The system uses the following Google Sheets spreadsheet as its backend:

🔗 Google Sheets – https://docs.google.com/spreadsheets/d/1RrkZTiz2HmgqwZcrx9iIOZsfSTclBR8Tz_wFNbgCwbE/edit?usp=sharing

This spreadsheet contains two sheets:

Business Listings – the main dataset of scraped businesses

logs – execution and error logs

---

## Deliverables

1. **Automation Script with Configuration Options and Error Logging:**

   * `script.js`: Handles user input, performs parsing of search result pages, displays businesses, and sends parsed data to Google Apps Script.
   * `code.gs`: Google Apps Script for receiving parsed business data and writing it to Google Sheets. Includes duplicate detection and logging.
   * On-demand automation (triggered by frontend).
   * Duplicate detection (by business name + address).
   * Basic data validation.

2. **Google Sheets Integration and Sample Datasets:**

   * `code.gs` automatically creates a spreadsheet (default name: **Local Business Scraper Data**) with two sheets:

     * **Business Listings** (main dataset)
     * **logs** (execution logs)
   * Sample data will appear once scraping and parsing succeed.

3. **Documentation (Setup & Usage, Architecture Overview, Legal Compliance Considerations):**

   * This `README.md` file serves as documentation.

---

## Tech Stack

* **Frontend UI:** Static HTML (`index.html`)
* **Frontend Functionality:** JavaScript (`script.js`)
* **Backend/Automation:** Google Apps Script (`code.gs`)
* **Database:** Google Sheets

---

## Setup & Usage

### 1. Google Apps Script Setup (`code.gs`)

1. **Create a New Google Apps Script Project:**

   * Go to [Google Apps Script](https://script.google.com/home).
   * Create a new project.
   * Copy the contents of `code.gs` into the project’s `Code.gs`.

2. **Deploy as Web App:**

   * In the Apps Script editor, click **Deploy > New Deployment**.
   * Select **Web App**.
   * **Execute as:** Me (your Google account).
   * **Who has access:** Anyone.
   * Deploy and copy the **Web App URL**.

---

### 2. Frontend Setup (`index.html` and `script.js`)

1. **Update `script.js`:**

   * Locate the line:

     ```js
     const APP_SCRIPT_URL = 'YOUR_APP_SCRIPT_WEB_APP_URL_HERE';
     ```
   * Replace it with your copied Google Apps Script Web App URL.

2. **Run the frontend:**

   * Open `index.html` in your browser.
   * Enter a **Business Type** and **Location**.
   * Click **Scrape Businesses**.

3. **Check Google Sheets:**

   * The parsed data will be saved into your spreadsheet.

---

## Architecture Overview

* **Frontend (`index.html`, `script.js`):**

  * Provides a simple UI for entering business type and location.
  * Parses the returned search page (heuristic parser).
  * Displays results on the page.
  * Sends parsed businesses to Google Apps Script for storage.

* **Google Apps Script (`code.gs`):**

  * Receives business data via POST.
  * Appends non-duplicate entries into the **Business Listings** sheet.
  * Logs events into the **logs** sheet.

* **Google Sheets:**

  * Acts as the structured database for storing business listings.

---

## Limitations

* The parser is **heuristic and fragile** because Google Maps uses dynamic loading and anti-bot protections.
* Without an official API (like **Google Places API**), data extraction may be incomplete (e.g., missing addresses, ratings, or contacts).
* This implementation is suitable for **demonstration and educational purposes**, but **not reliable for production scraping**.

---

## Legal Compliance Considerations

* **Terms of Service:** Automated scraping of Google Maps violates Google’s Terms of Service.
* **Data Privacy:** Do not collect sensitive or personal data without proper consent.
* **Copyright:** Be mindful of copyright restrictions when storing or redistributing scraped data.
* **Disclaimer:** This project is for **educational purposes only**. Users are responsible for ensuring compliance with all applicable laws and service terms.



