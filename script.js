// script.js
const SCRAPER_API_KEY = '94bb19080227ead81d287f2988bb5d3d';

// Hardcode your Google Apps Script Web App URL here
const APP_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwcmKXo1dTeQBzm5vVp0RKHac8-X6C2SIuHk0kLnS55VLjlMTv7YXd594R1FsBSRjVy0Q/exec';

document.addEventListener('DOMContentLoaded', () => {
  const scrapeButton = document.getElementById('scrapeButton');
  const businessTypeInput = document.getElementById('businessType');
  const locationInput = document.getElementById('location');
  const loadingMessage = document.getElementById('loading');
  const errorMessage = document.getElementById('error');
  const businessListDiv = document.getElementById('businessList');
  const debugOutput = document.getElementById('debugOutput');
  const maxResultsSelect = document.getElementById('maxResults');

  function debugLog(...args) {
    console.log(...args);
    if (debugOutput) {
      debugOutput.value += args.map(a => (typeof a === 'string' ? a : JSON.stringify(a, null, 2))).join(' ') + '\n';
      debugOutput.scrollTop = debugOutput.scrollHeight;
    }
  }

  async function scrapeGoogleMaps(businessType, location, maxResults = 25) {
    const q = encodeURIComponent(`${businessType} in ${location}`);
    const scraperApiUrl =
      `https://api.scraperapi.com?api_key=${SCRAPER_API_KEY}` +
      `&url=https://www.google.com/maps/search/${q}` +
      `&render=true&device_type=desktop&country_code=us` +
      `&wait_for_selector=.Nv2PK&wait_for_timeout=20000&bypass=captcha&premium=true`;

    debugLog('Calling ScraperAPI URL:', scraperApiUrl);

    try {
      const resp = await fetch(scraperApiUrl);
      if (!resp.ok) throw new Error(`ScraperAPI HTTP error: ${resp.status}`);
      const html = await resp.text();
      debugLog('Received HTML length', html.length);
      const parsed = parseGoogleMapsHtml(html);
      return parsed.slice(0, maxResults);
    } catch (err) {
      debugLog('ScraperAPI error', err.message || err);
      throw err;
    }
  }

  function parseGoogleMapsHtml(htmlContent) {
    const businesses = [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(htmlContent, 'text/html');
    debugLog('Attempting to parse HTML...');

    let foundData = false;

    // ======= structured JSON blobs (primary method) =======
    const scriptTags = doc.querySelectorAll('script');
    scriptTags.forEach(script => {
      const text = (script.textContent || '').trim();
      if (!text) return;

      const startsJson = text[0] === '[' || text.startsWith(')]}') || text.startsWith(')]}\'');
      if (!startsJson) return;

      let clean = text;
      if (text.startsWith(')]}\'')) clean = text.substring(4);
      else if (text.startsWith(')]}')) clean = text.substring(3);

      if (clean.length < 200) return;

      let parsed;
      try { parsed = JSON.parse(clean); } catch { return; }

      const traverse = node => {
        if (!node) return;
        if (Array.isArray(node)) {
          try {
            if (node.length > 11 && typeof node[11] === 'string') {
              const name = node[11];
              const address = (node[39] || node[16] || node[13] || 'N/A');
              const possibleRating = Array.isArray(node[21]) ? node[21][0] : (node[14] || 'N/A');
              const possibleReviews = Array.isArray(node[21]) ? node[21][1] : 'N/A';
              const website = (node[7] && node[7][0]) || 'N/A';
              const phone = node[10] || 'N/A';
              if (name && !businesses.some(b => b.name === name && b.address === address)) {
                businesses.push({
                  name: String(name).trim(),
                  address: typeof address === 'string' ? address.trim() : 'N/A',
                  category: node[13] || 'N/A',
                  rating: possibleRating || 'N/A',
                  reviewCount: possibleReviews || 'N/A',
                  website,
                  contact: phone
                });
                foundData = true;
              }
            }
          } catch {}
          node.forEach(traverse);
        } else if (typeof node === 'object') {
          Object.values(node).forEach(traverse);
        }
      };
      traverse(parsed);
    });

    // ======= JSON-LD schema fallback =======
    if (!foundData) {
      const jsonld = doc.querySelectorAll('script[type="application/ld+json"]');
      for (const s of jsonld) {
        try {
          const j = JSON.parse(s.textContent || '{}');
          (Array.isArray(j) ? j : [j]).forEach(item => {
            if (item['@type'] && String(item['@type']).toLowerCase().includes('localbusiness')) {
              businesses.push({
                name: item.name || 'N/A',
                address: item.address?.streetAddress || item.address?.addressLocality || 'N/A',
                category: item.servesCuisine || item['@type'] || 'N/A',
                rating: item.aggregateRating?.ratingValue || 'N/A',
                reviewCount: item.aggregateRating?.reviewCount || 'N/A',
                website: item.url || 'N/A',
                contact: item.telephone || 'N/A'
              });
              foundData = true;
            }
          });
        } catch {}
      }
    }

    // ======= Regex fallback upgrade =======
    if (!foundData) {
      debugLog('No structured JSON detected; trying fallback regex.');

      // name
      const nameRegex = /"title":"([^"]+)"/g;
      // address
      const addrRegex = /\[\"[0-9]+\",\"[^\"]+\",\"([^\"]+)\",\d+,\d+]/g;
      // rating + reviews
      const ratingRegex = /"aria-label":"Rated ([0-9.]+) out of 5, ([0-9,]+) reviews"/g;

      let names = [], addrs = [], ratings = [];

      let m;
      while ((m = nameRegex.exec(htmlContent)) !== null) names.push(m[1]);
      while ((m = addrRegex.exec(htmlContent)) !== null) addrs.push(m[1]);
      while ((m = ratingRegex.exec(htmlContent)) !== null) ratings.push({ rating: m[1], reviews: m[2] });

      names.forEach((n, i) => {
        if (!businesses.some(b => b.name === n)) {
          businesses.push({
            name: n,
            address: addrs[i] || 'N/A',
            category: 'N/A',
            rating: ratings[i]?.rating || 'N/A',
            reviewCount: ratings[i]?.reviews || 'N/A',
            website: 'N/A',
            contact: 'N/A'
          });
        }
      });
    }

    // ======= Last ditch: /maps/place links =======
    if (businesses.length === 0) {
      debugLog('Falling back to /maps/place/ link scan.');
      const placeRegex = /"https:\/\/www\.google\.com\/maps\/place\/([^"]+)"/g;
      let match;
      while ((match = placeRegex.exec(htmlContent)) !== null) {
        const rawName = decodeURIComponent(match[1].split('/')[0].replace(/\+/g, ' '));
        if (!businesses.some(b => b.name === rawName)) {
          businesses.push({
            name: rawName,
            address: 'N/A',
            category: 'N/A',
            rating: 'N/A',
            reviewCount: 'N/A',
            website: `https://www.google.com/maps/place/${match[1]}`,
            contact: 'N/A'
          });
        }
      }
    }

    debugLog('parseGoogleMapsHtml -> candidates found:', businesses.length);
    return businesses;
  }

  function displayBusinesses(businesses) {
    businessListDiv.innerHTML = '';
    if (!businesses || businesses.length === 0) {
      businessListDiv.innerHTML = '<p>No businesses found.</p>';
      return;
    }
    businesses.forEach(b => {
      const card = document.createElement('div');
      card.className = 'business-card';
      card.innerHTML = `
        <h3>${escapeHtml(b.name)}</h3>
        <p><strong>Address:</strong> ${escapeHtml(b.address)}</p>
        <p><strong>Category:</strong> ${escapeHtml(b.category)}</p>
        <p><strong>Rating:</strong> ${escapeHtml(String(b.rating))} (${escapeHtml(String(b.reviewCount))} reviews)</p>
        <p><strong>Website:</strong> ${b.website && b.website !== 'N/A' ? `<a href="${escapeAttr(b.website)}" target="_blank">${escapeHtml(b.website)}</a>` : 'N/A'}</p>
        <p><strong>Contact:</strong> ${escapeHtml(b.contact)}</p>
      `;
      businessListDiv.appendChild(card);
    });
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => (
      { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]
    ));
  }
  function escapeAttr(s) { return escapeHtml(s).replace(/"/g,'&quot;'); }

  scrapeButton.addEventListener('click', async () => {
    errorMessage.textContent = '';
    if (debugOutput) debugOutput.value = '';
    businessListDiv.innerHTML = '';
    loadingMessage.style.display = 'block';

    const businessType = businessTypeInput.value.trim();
    const location = locationInput.value.trim();
    const maxResults = parseInt(maxResultsSelect.value, 10) || 25;

    if (!businessType || !location) {
      errorMessage.textContent = 'Please enter both business type and location.';
      loadingMessage.style.display = 'none';
      return;
    }

    try {
      const results = await scrapeGoogleMaps(businessType, location, maxResults);
      displayBusinesses(results);

      if (APP_SCRIPT_URL) {
        debugLog('Posting results to Apps Script:', APP_SCRIPT_URL);
        await fetch(APP_SCRIPT_URL, {
          method: 'POST',
          mode: 'no-cors',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ businesses: results, source: 'scraperapi' }),
        });
        debugLog('Posted to Apps Script (no-cors, cannot read response).');
      }
    } catch (err) {
      errorMessage.textContent = 'Scraping failed: ' + (err.message || err);
      debugLog('Scraping failed', err);
    } finally {
      loadingMessage.style.display = 'none';
    }
  });
});
