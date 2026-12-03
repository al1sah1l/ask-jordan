/** Preserve dialogue lines and break older dense passages into readable paragraphs. */
export function narrativeParagraphs(text: string): string[] {
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  return text.replace(/\r\n?/g, "\n").split(/\n+/).flatMap(line => {
    const paragraph = line.trim();
    if (!paragraph) return [];
    if (/^[“"‘]/u.test(paragraph)) return [paragraph];
    const sentences = Array.from(segmenter.segment(paragraph), part => part.segment.trim());
    const result: string[] = [];
    let group: string[] = [];
    for (const sentence of sentences) {
      if (group.length && (group.length >= 2 || `${group.join(" ")} ${sentence}`.split(/\s+/).length > 50)) {
        result.push(group.join(" "));
        group = [];
      }
      group.push(sentence);
    }
    if (group.length) result.push(group.join(" "));
    return result;
  });
}

/** Read saved challenges whether their steps use newlines or inline numbers. */
export function activitySteps(text: string): string[] {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return [];

  const markers = Array.from(normalized.matchAll(/(?:^|\s+)(\d{1,2})[.)]\s+/g));
  const prefix = normalized.slice(0, markers[0]?.index ?? normalized.length).trim();
  const consecutive = markers.length > 1 && markers.every((marker, index) =>
    Number(marker[1]) === Number(markers[0][1]) + index);
  const numbered = markers.length > 0 && (markers[0].index === 0 || consecutive ||
    (Number(markers[0][1]) === 2 && /[.!?]$/.test(prefix)));
  if (numbered) {
    return [prefix, ...markers.map((marker, index) => normalized.slice(
      marker.index! + marker[0].length, markers[index + 1]?.index ?? normalized.length,
    ))].map(step => step.replace(/\s+/g, " ").trim()).filter(Boolean);
  }

  const lines = normalized.split(/\n+/).map(line => line.replace(/^\s*[-*•]\s+/, "").trim()).filter(Boolean);
  if (lines.length > 1 || /^[-*•]\s+/.test(normalized)) return lines;
  return Array.from(new Intl.Segmenter("en", { granularity: "sentence" }).segment(lines[0]),
    part => part.segment.trim()).filter(Boolean);
}
