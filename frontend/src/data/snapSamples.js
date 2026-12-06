// Judge mode's sample photo for each Snap option, one entry per option.
// `sha256` is the file's hash: the backend answers these bytes without ILMU,
// and the app answers them offline too (prepared/match.js).
export const SNAP_SAMPLES = {
  timetable: { src: '/samples/timetable.png', name: 'timetable.png', type: 'image/png', alt: 'Sample timetable: five classes in a spreadsheet', sha256: '6b6e19864c0bf71c74013f72220380666b7f98c93818e045672567b9c4b8808a' },
  locate: { src: '/samples/where-i-am.jpg', name: 'where-i-am.jpg', type: 'image/jpeg', alt: 'Sample photo: the Auditorium 2 door display', sha256: '4afb4c27a4d1a3c86ce1a4f9ab04d0c3247f902b72a8ae37d51102f948258843' },
  event: { src: '/samples/event-poster.png', name: 'event-poster.png', type: 'image/png', alt: 'Sample poster: NVIDIA Workshop, 8 and 9 October', sha256: '891a0fa73916bf2d014037b4637438dd19d127f6bfccf7506312c2b78de80a79' },
}
