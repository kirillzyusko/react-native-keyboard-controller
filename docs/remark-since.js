// `## Title <Since version="1.2.0" />`: drops the space before the tag, so the
// heading id stays `title` (a trailing space would turn it into `title-`).
function trimSpaceBeforeSince(node) {
  if (node.type === "heading") {
    node.children.forEach((child, index) => {
      const previous = node.children[index - 1];

      if (child.name === "Since" && previous?.type === "text") {
        previous.value = previous.value.trimEnd();
      }
    });
  } else {
    node.children?.forEach(trimSpaceBeforeSince);
  }
}

function remarkSince() {
  return trimSpaceBeforeSince;
}

module.exports = { remarkSince };
