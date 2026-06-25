const fs = require('fs');
const path = require('path');

const txtPath = path.join(__dirname, '..', 'petrolpriceAPI.txt');
const jsonPath = path.join(__dirname, '..', 'data', 'cities.json');

try {
  const content = fs.readFileSync(txtPath, 'utf8');
  const lines = content.split(/\r?\n/);
  
  // Cities start from line index 2 (which is line 3, since array is 0-indexed)
  // Skip the URL at line 0 and the blank line at line 1
  const cities = lines
    .slice(2)
    .map(line => line.trim())
    .filter(line => line.length > 0);
  
  // Ensure we don't have duplicates
  const uniqueCities = [...new Set(cities)].sort();
  
  // Ensure target directory exists
  const dir = path.dirname(jsonPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  
  fs.writeFileSync(jsonPath, JSON.stringify(uniqueCities, null, 2), 'utf8');
  console.log(`Successfully parsed ${uniqueCities.length} cities and wrote to data/cities.json`);
} catch (error) {
  console.error('Error parsing cities:', error);
  process.exit(1);
}
