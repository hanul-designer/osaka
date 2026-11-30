const shapes = {
  '교통': '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 10h14M9 6h6m-7 9h.01m8 0h.01M8 18l-2 3m10-3 2 3"/>',
  '숙소': '<path d="M3 18V7m18 11v-5a2 2 0 0 0-2-2H3m0 5h18M6 11V8h5v3"/>',
  '맛집': '<path d="M5 3v6a3 3 0 0 0 6 0V3M8 3v18m11 0V3c-3 2-4 5-4 9h4"/>',
  '카페': '<path d="M4 5h13v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zm13 2h2a2 2 0 0 1 0 4h-2M3 21h17"/>',
  '쇼핑': '<path d="M5 8h14l1 12H4zm4 0V6a3 3 0 0 1 6 0v2"/>',
  '구경': '<path d="M4 7h4l2-3h4l2 3h4v12H4z"/><circle cx="12" cy="13" r="3"/>',
  '항공': '<path d="M22 2 9 15m13-13-4 20-5-9-9-5z"/>',
  '메모': '<path d="M6 3h9l4 4v14H6zm8 0v5h5M9 12h7m-7 4h7"/>',
};
export const tripIcons = Object.fromEntries(Object.entries(shapes).map(([kind,shape]) => [
  kind, '<svg class="trip-icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' + shape + '</svg>',
]));
