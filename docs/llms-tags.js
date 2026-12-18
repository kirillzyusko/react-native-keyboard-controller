// Platform labels (`<div className="label ios">`) and version tags (`<Since>`)
// get their text from CSS, so llms.txt (built from the HTML) loses them. This
// rehype plugin writes them out as text, e.g.
// "### `preload` (iOS only, no-op on other platforms; since 1.18.0)".
const LABELS = {
  android: "Android only, no-op on other platforms",
  ios: "iOS only, no-op on other platforms",
};

function tagText(node) {
  const className = node.properties?.className ?? [];

  if (className.includes("since")) {
    return `since ${node.properties.dataVersion.replace(/\+$/, "")}`;
  }
  if (className.includes("label")) {
    return className.map((name) => LABELS[name]).find(Boolean);
  }

  return undefined;
}

function replaceTags(node) {
  if (!node.children) {
    return;
  }

  const children = [];
  let tags = [];
  const flush = () => {
    if (tags.length === 0) {
      return;
    }

    const previous = children[children.length - 1];
    const space =
      previous?.type === "text" && /\s$/.test(previous.value) ? "" : " ";

    children.push({ type: "text", value: `${space}(${tags.join("; ")})` });
    tags = [];
  };

  for (const child of node.children) {
    const text = tagText(child);

    if (text) {
      tags.push(text);
    } else {
      flush();
      replaceTags(child);
      children.push(child);
    }
  }
  flush();
  node.children = children;
}

function rehypeTagsAsText() {
  return replaceTags;
}

module.exports = { rehypeTagsAsText };
