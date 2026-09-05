// Safari still exposes the prefixed constructor and nothing else.
interface Window {
  webkitAudioContext?: typeof AudioContext;
}
