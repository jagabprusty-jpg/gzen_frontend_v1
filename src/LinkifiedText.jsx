import React from "react";

const URL_REGEX =
  /((?:https?:\/\/|www\.)[^\s<>"'`]+|(?<![@\w./-])(?:[a-zA-Z0-9-]+\.)+(?:com|org|net|io|dev|ai|in|co|edu|gov|app|me|xyz|info|uk)(?:\/[^\s<>"'`]*)?)/gi;

function splitTrailingPunctuation(raw) {
  let url = raw;
  let trailing = "";

  while (url.length > 0) {
    const last = url[url.length - 1];
    if (".,!?;:'\"".includes(last)) {
      trailing = last + trailing;
      url = url.slice(0, -1);
    } else if (last === ")") {
      const opens = (url.match(/\(/g) || []).length;
      const closes = (url.match(/\)/g) || []).length;
      if (closes > opens) {
        trailing = last + trailing;
        url = url.slice(0, -1);
      } else {
        break;
      }
    } else if (last === "]") {
      const opens = (url.match(/\[/g) || []).length;
      const closes = (url.match(/\]/g) || []).length;
      if (closes > opens) {
        trailing = last + trailing;
        url = url.slice(0, -1);
      } else {
        break;
      }
    } else {
      break;
    }
  }

  return { url, trailing };
}

function toSafeHttpHref(rawUrl) {
  const candidate = /^https?:\/\//i.test(rawUrl)
    ? rawUrl
    : `https://${rawUrl}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return null;
  }
  return null;
}

export default function LinkifiedText({ text }) {
  if (!text) return null;

  const parts = [];
  let lastIndex = 0;

  for (const match of text.matchAll(URL_REGEX)) {
    const start = match.index ?? 0;
    const rawToken = match[0];

    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }

    const { url, trailing } = splitTrailingPunctuation(rawToken);
    const safeHref = url ? toSafeHttpHref(url) : null;

    if (safeHref) {
      parts.push(
        <a
          key={`${start}-${url}`}
          href={safeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-link"
          onClick={(e) => e.stopPropagation()}
        >
          {url}
        </a>
      );
      if (trailing) {
        parts.push(trailing);
      }
    } else {
      parts.push(rawToken);
    }

    lastIndex = start + rawToken.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return <>{parts}</>;
}
