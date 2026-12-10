const SCENES = ['loading', 'intro', 'hero', 'about', 'zoom', 'record', 'back', 'end', 'work', 'fallback'];

export function setScene(name) {
  if (!SCENES.includes(name)) throw new Error(`Unknown scene: ${name}`);
  document.body.dataset.scene = name;
}

export function setRecord(i) {
  if (i === null) delete document.body.dataset.record;
  else document.body.dataset.record = String(i);
}
