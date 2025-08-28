// code.gs - Google Apps Script

const SPREADSHEET_NAME = 'Nithiya - LocalBusinessScraper | Vleafy Technologies';
const SHEET_LIST_NAME = 'Business Listings';
const SHEET_LOG_NAME = 'logs';

// Ensure spreadsheet + sheets exist
function _ensureSheets() {
  let ss;
  const files = DriveApp.getFilesByName(SPREADSHEET_NAME);
  if (files.hasNext()) {
    ss = SpreadsheetApp.open(files.next());
  } else {
    ss = SpreadsheetApp.create(SPREADSHEET_NAME);
  }

  let listSheet = ss.getSheetByName(SHEET_LIST_NAME);
  if (!listSheet) {
    listSheet = ss.insertSheet(SHEET_LIST_NAME);
    const headers = [
      'Created At (UTC)',
      'Name',
      'Address',
      'Category/Type',
      'Rating',
      'Review Count',
      'Website',
      'Contact',
      'Source'
    ];
    listSheet.appendRow(headers);
  }

  let logSheet = ss.getSheetByName(SHEET_LOG_NAME);
  if (!logSheet) {
    logSheet = ss.insertSheet(SHEET_LOG_NAME);
    logSheet.appendRow(['Timestamp (UTC)', 'Level', 'Message', 'Details']);
  }

  return { ss, listSheet, logSheet };
}

// Validate + normalize
function validateBusiness(b) {
  if (!b || !b.name) return { ok: false, err: 'missing name' };
  const name = String(b.name || '').trim();
  const address = (b.address && String(b.address || '').trim()) || 'N/A';
  const category = (b.category && String(b.category || '').trim()) || 'N/A';
  const rating = (b.rating !== undefined && b.rating !== null) ? String(b.rating) : 'N/A';
  const reviewCount = (b.reviewCount !== undefined && b.reviewCount !== null) ? String(b.reviewCount) : 'N/A';
  const website = (b.website && String(b.website || '').trim()) || 'N/A';
  const contact = (b.contact && String(b.contact || '').trim()) || 'N/A';
  return { ok: true, value: { name, address, category, rating, reviewCount, website, contact } };
}

// Check duplicates (name + address)
function isDuplicate(listSheet, name, address) {
  const data = listSheet.getDataRange().getValues();
  if (data.length <= 1) return false;
  name = (name || '').toLowerCase();
  address = (address || '').toLowerCase();
  for (let i = 1; i < data.length; i++) {
    const row = data[i];
    const existingName = (row[1] || '').toString().toLowerCase();
    const existingAddress = (row[2] || '').toString().toLowerCase();
    if (existingName && existingName === name && existingAddress && existingAddress === address) {
      return true;
    }
  }
  return false;
}

function logMessage(logSheet, level, message, details) {
  logSheet.appendRow([new Date().toUTCString(), level, message, details || '']);
}

// --- MAIN ENTRYPOINT ---
function doPost(e) {
  const { listSheet, logSheet } = _ensureSheets();
  try {
    let payload = null;

    // Always attempt JSON.parse if content exists, regardless of type
    if (e && e.postData && e.postData.contents) {
      try {
        payload = JSON.parse(e.postData.contents);
      } catch (ex) {
        logMessage(logSheet, 'WARN', 'Failed JSON.parse', e.postData.contents);
      }
    }

    // Fallback: sometimes data comes in parameters
    if (!payload && e && e.parameter && Object.keys(e.parameter).length) {
      payload = e.parameter;
    }

    if (!payload || !payload.businesses || !Array.isArray(payload.businesses)) {
      logMessage(logSheet, 'WARN', 'Invalid payload or missing businesses array', JSON.stringify(payload));
      return ContentService.createTextOutput(JSON.stringify({
        ok: false,
        message: 'Invalid payload or missing businesses array'
      })).setMimeType(ContentService.MimeType.JSON);
    }

    const results = { inserted: 0, duplicates: 0, invalid: 0, total: payload.businesses.length };

    for (const raw of payload.businesses) {
      const v = validateBusiness(raw);
      if (!v.ok) {
        results.invalid++;
        logMessage(logSheet, 'WARN', 'Invalid business item', JSON.stringify(raw));
        continue;
      }
      const { name, address, category, rating, reviewCount, website, contact } = v.value;
      if (isDuplicate(listSheet, name, address)) {
        results.duplicates++;
        continue;
      }
      listSheet.appendRow([
        new Date().toUTCString(),
        name,
        address,
        category,
        rating,
        reviewCount,
        website,
        contact,
        payload.source || 'scraperapi'
      ]);
      results.inserted++;
    }

    logMessage(logSheet, 'INFO', 'doPost finished', JSON.stringify(results));
    return ContentService.createTextOutput(JSON.stringify({ ok: true, results }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    logMessage(logSheet, 'ERROR', 'Exception in doPost', err.toString());
    return ContentService.createTextOutput(JSON.stringify({ ok: false, message: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// --- OPTIONAL: Scheduled triggers ---
function createHourlyTrigger() {
  ScriptApp.newTrigger('scheduledScrapeRunner')
    .timeBased()
    .everyHours(3)
    .create();
}

function scheduledScrapeRunner() {
  const { logSheet } = _ensureSheets();
  logMessage(logSheet, 'INFO', 'scheduledScrapeRunner fired',
             'No scraping implemented here; only frontend uses ScraperAPI.');
}
