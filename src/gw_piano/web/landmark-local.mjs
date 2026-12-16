/** Local changes to the notable detections in landmarks.mjs, for one site.
 * An entry with `replaces` swaps that landmark for a different event; any other entry matches a
 * landmark by `name` and rewords it. `title` and `text` show on the website, touch screen and
 * fact cards; `banner` is the shorter text on the printed banner.
 * To run GW Piano elsewhere, replace these entries with your own, or use `export const localLandmarks = [];`
 * for the shared set. */
export const localLandmarks = [
  {replaces: 'GW190412', name: 'GW230529_181500', label: 'GW230529', title: 'Picked out by Portsmouth',
    text: 'Seen by just one detector, and found within 15 seconds by the single-detector search in PyCBC Live, developed at the University of Portsmouth. A neutron star merged with a 3.6 solar-mass companion.',
    banner: 'Seen by one detector and found within 15 seconds by PyCBC Live single-detector search, developed at Portsmouth.'},
];
