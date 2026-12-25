#!/usr/bin/env node
/** Exits 1 when prices.json has not been updated for more than 90 days. */
'use strict';

const fs = require('fs');
const path = require('path');

const MAX_DAYS = 90;
const { updated } = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'prices.json'), 'utf8'));
const days = Math.floor((Date.now() - Date.parse(updated)) / 86400000);

if (!(days <= MAX_DAYS)) {
    console.error(`prices.json: updated ${updated}, ${days} days ago (max ${MAX_DAYS})`);
    process.exit(1);
}
console.log(`prices.json: updated ${updated}, ${days} days ago`);
