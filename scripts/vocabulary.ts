// Keeps disease and diagnosis words out of README, docs and site text: ownpulse is a wellbeing tool, not a medical device.
// Usage: node scripts/vocabulary.ts [file...]. Without files it checks every tracked Markdown and HTML file outside fixtures.
// The message catalog has its own rules and is not checked here.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

// The bare verb "diagnose" stays allowed for the disclaimer ("It does not diagnose, treat or prevent anything").
const WORDS =
  /\b(diagnos(?:is|es|ed|ing|tics?)|diseases?|disorders?|illness(?:es)?|syndromes?|symptoms?|patholog\w*|afib|atrial\s+fibrillation|arrhythmias?|tachycardia|bradycardia|hypertension|hypotension|apno?ea|insomnia|diabet\w*|covid|infections?|depression|anxiety)\b/gi;

const files =
  process.argv.length > 2
    ? process.argv.slice(2)
    : execFileSync('git', ['ls-files', '-z', '--', '*.md', '*.html', ':(exclude,glob)**/fixtures/**'], {
        encoding: 'utf8',
      })
        .split('\0')
        .filter(Boolean);

let found = 0;
for (const file of files) {
  // The whole file, so a term wrapped across lines still matches.
  const text = readFileSync(file, 'utf8');
  for (const match of text.matchAll(WORDS)) {
    console.log(`${file}:${text.slice(0, match.index).split('\n').length}: "${match[0].replace(/\s+/g, ' ')}"`);
    found++;
  }
}
if (found > 0) {
  console.log(`${found} disease or diagnosis word(s). Describe values and changes, never a medical condition.`);
  process.exit(1);
}
