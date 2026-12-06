// Judge mode's sample photo for each Snap option, one entry per option.
// `sha256` is the file's hash: the backend answers these bytes without ILMU,
// and the app answers them offline too (prepared/match.js). `servedSha256` is
// the re-encoded copies a CDN may hand out instead of the file.
export const SNAP_SAMPLES = {
  timetable: { src: '/samples/timetable.png', name: 'timetable.png', type: 'image/png', alt: 'Timetable spreadsheet, five classes', sha256: '6b6e19864c0bf71c74013f72220380666b7f98c93818e045672567b9c4b8808a', servedSha256: ['c77643cf93c6ed2f8c1f8677bb58c3046bbdec71c19747bce65c5135943c6a26', 'cdd9563bd4dd05ba3fd559160ce35186afbb9c51e9d55bfc1aefd37f75c3e3bc'] },
  locate: { src: '/samples/where-i-am.jpg', name: 'where-i-am.jpg', type: 'image/jpeg', alt: 'Auditorium 2 entrance sign', sha256: '0fe143b9898e97282af631acef0387d7645803ae40cd6d8e8125e8c8212c2b79', servedSha256: ['9e4df564adfafd21f60bc2aab877df914ea682809a0a092c857c0400d6507415', 'd6688801e30445602d03bacd60cdade80f0615467609804b7f58a50a7647bac4'] },
  event: { src: '/samples/event-poster.png', name: 'event-poster.png', type: 'image/png', alt: 'NVIDIA Workshop poster, 8 and 9 October', sha256: '891a0fa73916bf2d014037b4637438dd19d127f6bfccf7506312c2b78de80a79', servedSha256: ['9dea3397edaad0e70d29cc987ac1980a04bbe238710e2fa343124203b27e9ba2', 'bb9fddbb1b062d2605f075eaf0d6c8c6cc351327c8e77219d7e978e53da45f01'] },
}
