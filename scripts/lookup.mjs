#!/usr/bin/env node
// Usage: npm run lookup -- "200 N Spring St, Los Angeles, CA"
//        npm run lookup -- --point -118.2427,34.0537
//        npm run lookup -- --point "-118.1,34.1;-118.1001,34.1"   (several parcels as one site)
import { loadData } from './load-data.mjs';
import { reportForAddress, reportForPoint, ab2011ForReport, exclusionsForReport } from '../src/lib/lookup.js';

const args = process.argv.slice(2);
const data = await loadData();
let report;
if (args[0] === '--point') {
  const [first, ...more] = args[1].split(';').map((x) => x.split(',').map(Number));
  report = await reportForPoint(data, first, { more });
} else {
  report = await reportForAddress(data, args.join(' '));
}
if (report.ok) {
  const ex = exclusionsForReport(data, report);
  [report.exclusions, report.ab2011] = await Promise.all([ex, ab2011ForReport(data, report, ex)]);
}
delete report.ab2011Context;
if (report.parcel) delete report.parcel.geometry;
delete report.provisions;
console.log(JSON.stringify(report, null, 2));
