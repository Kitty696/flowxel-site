// Checks what the "Any business" page works out from a pasted line: node tools/demo-builder/any_test.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
new Function(fs.readFileSync(path.join(here, '..', '..', 'studio', 'any', 'any-logic.js'), 'utf8'))();
const { classify, lines, sameBiz, place, missing } = globalThis.FXAny;
let pass = 0, fail = 0;
const eq = (name, a, b) => { if (JSON.stringify(a) === JSON.stringify(b)) pass++; else { fail++; console.log('FAIL  ' + name + '  got ' + JSON.stringify(a)); } };
const kind = (s) => { const c = classify(s); return c && c.kind; };

eq('bare domain', classify('tamworthflorist.com.au'), { kind: 'site', website: 'tamworthflorist.com.au', label: 'tamworthflorist.com.au' });
eq('full address', classify(' https://www.ballaratyoga.com.au/classes '), { kind: 'site', website: 'https://www.ballaratyoga.com.au/classes', label: 'ballaratyoga.com.au' });
eq('maps short link', kind('https://maps.app.goo.gl/AbC123'), 'maps');
eq('maps long link', kind('https://www.google.com/maps/place/Designer+Bunches/@-31.09,150.93,17z'), 'maps');
eq('maps without https', classify('google.com/maps/place/X').maps, 'https://google.com/maps/place/X');
eq('google.com alone is a site, not a maps link', kind('google.com'), 'site');
eq('facebook page refused', kind('facebook.com/smithsbakery'), 'listing');
eq('instagram refused', kind('https://www.instagram.com/smiths/'), 'listing');
eq('email is not a site', kind('hello@smiths.com.au'), 'name');
eq('name, town', classify('Designer Bunches, Tamworth'), { kind: 'name', business: 'Designer Bunches', town: 'Tamworth', state: '', label: 'Designer Bunches, Tamworth' });
eq('name in town', classify('Saltwater Physio in Byron Bay'), { kind: 'name', business: 'Saltwater Physio', town: 'Byron Bay', state: '', label: 'Saltwater Physio, Byron Bay' });
eq('name, town state', classify('Smith\'s Bakery, Dubbo NSW 2830'), { kind: 'name', business: "Smith's Bakery", town: 'Dubbo', state: 'NSW', label: "Smith's Bakery, Dubbo" });
eq('name only', classify('Ballarat Yoga'), { kind: 'name', business: 'Ballarat Yoga', town: '', state: '', label: 'Ballarat Yoga' });
eq('"in" inside a name is kept', classify('Made in Italy Pizza').business, 'Made in Italy Pizza');
eq('a name starting with a number', classify('3 Blue Ducks, Byron Bay').business, '3 Blue Ducks');
eq('list bullet dropped', classify('- Ballarat Yoga').business, 'Ballarat Yoga');
eq('numbered list dropped', classify('2. ballaratyoga.com.au').kind, 'site');
eq('blank', classify('   '), null);
eq('one letter', classify('x'), null);

const many = lines('tamworthflorist.com.au\n\nhttps://tamworthflorist.com.au\nBallarat Yoga\nballarat yoga\n' + Array.from({ length: 12 }, (_, i) => 'Shop ' + i + ', Dubbo').join('\n'));
eq('ten at most, repeats dropped', [many.items.length, many.dropped, many.items[0].kind, many.items[1].label], [10, 4, 'site', 'Ballarat Yoga']);

eq('same business', sameBiz('Designer Bunches', 'Designer Bunches - Tamworth Florist'), true);
eq('pty ltd ignored', sameBiz('Smith Bakery Pty Ltd', 'Smith Bakery'), true);
eq('different business', sameBiz('Designer Bunches', 'Tamworth Flower Shed'), false);
eq('empty is never the same', sameBiz('', 'Anything'), false);

eq('AU address', place('70 Brisbane St, Tamworth NSW 2340, Australia'), { town: 'Tamworth', state: 'NSW', market: 'AU' });
eq('AU two-word town', place('Shop 2/14 Jonson St, Byron Bay NSW 2481, Australia'), { town: 'Byron Bay', state: 'NSW', market: 'AU' });
eq('AU mobile business, no postcode', place('Marrickville NSW, Australia'), { town: 'Marrickville', state: 'NSW', market: 'AU' });
eq('US address', place('120 Main St, Sarasota, FL 34236, USA'), { town: 'Sarasota', state: 'FL', market: 'US' });
eq('UK address', place('4 Abbey St, Bath BA1 1NN, UK'), { town: 'Bath', state: '', market: 'UK' });
eq('no address', place(''), { town: '', state: '', market: '' });

eq('nothing yet', missing({}), ['Business', 'Phone', 'Town']);
eq('website stands in for the town', missing({ Business: 'X', Phone: '02 6766 7706', Website: 'x.com.au' }), []);
eq('phone still needed', missing({ Business: 'X', Town: 'Dubbo' }), ['Phone']);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
