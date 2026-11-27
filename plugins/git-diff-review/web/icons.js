// Lucide icons for the diff body's HTML strings; the React chrome uses lucide-react.
const SHAPES = {
  chevronRight: ['<path d="m9 18 6-6-6-6"/>'],
  chevronDown: ['<path d="m6 9 6 6 6-6"/>'],
  chevronUp: ['<path d="m18 15-6-6-6 6"/>'],
  copy: ['<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>', '<path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>'],
  openIn: ['<path d="M15 3h6v6"/>', '<path d="M10 14 21 3"/>', '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>'],
  comment: ['<path d="M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/>'],
  plus: ['<path d="M5 12h14"/>', '<path d="M12 5v14"/>'],
  unfold: ['<path d="m7 15 5 5 5-5"/>', '<path d="m7 9 5-5 5 5"/>'],
};

export function icon(name, size = 14) {
  return `<svg class="icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHAPES[name].join("")}</svg>`;
}
