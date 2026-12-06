// Judge mode's sample photo for each Snap option, one entry per option.
// `sha256` is the file's hash: the backend answers these bytes without ILMU,
// and the app answers them offline too (prepared/match.js).
export const SNAP_SAMPLES = {
  timetable: { src: '/samples/timetable.png', name: 'timetable.png', type: 'image/png', alt: 'Timetable spreadsheet, five classes', sha256: '6b6e19864c0bf71c74013f72220380666b7f98c93818e045672567b9c4b8808a' },
  locate: { src: '/samples/where-i-am.jpg', name: 'where-i-am.jpg', type: 'image/jpeg', alt: 'Auditorium 2 entrance sign', sha256: '0fe143b9898e97282af631acef0387d7645803ae40cd6d8e8125e8c8212c2b79' },
  event: { src: '/samples/event-poster.png', name: 'event-poster.png', type: 'image/png', alt: 'NVIDIA Workshop poster, 8 and 9 October', sha256: '891a0fa73916bf2d014037b4637438dd19d127f6bfccf7506312c2b78de80a79' },
}
