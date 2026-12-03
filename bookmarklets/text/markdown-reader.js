/**
 * @name 📖 Read Markdown
 * @category text
 * @description Render the page's Markdown source with GitHub styling.
 * @tags markdown, reader, render
 * @traits network, self-contained, third-party, no-cors
 * @added 2026-10-17
 * @featured false
 */
void function () {
  (function () {
    if (document.getElementById("md-reader-layout")) return void console.warn("Markdown already parsed.");
    // GitHub ships a light and a dark stylesheet; take the browser's preference
    // so a reader opened from a dark page is not a white flash.
    const dark = Boolean(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const theme = dark
      ? { page: "#0d1117", ink: "#c9d1d9", rail: "#010409", line: "#30363d", muted: "#8b949e", link: "#58a6ff", hover: "#79c0ff", sheet: "github-markdown-dark.min.css" }
      : { page: "#ffffff", ink: "#1f2328", rail: "#f6f8fa", line: "#d0d7de", muted: "#656d76", link: "#0969da", hover: "#0550ae", sheet: "github-markdown.min.css" };
    const source = document.querySelector("pre");
    const markdown = source ? source.textContent : document.body.innerText;
    document.body.style.backgroundColor = theme.page;
    document.body.style.colorScheme = dark ? "dark" : "light";
    document.body.innerHTML = `<div style="padding: 20px; font-family: sans-serif; color: ${theme.ink};">Formatting Markdown...</div>`;
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = `https://cdnjs.cloudflare.com/ajax/libs/github-markdown-css/5.5.0/${theme.sheet}`;
    document.head.appendChild(sheet);
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/marked/marked.min.js";
    script.onload = function () {
      const layout = document.createElement("div");
      layout.id = "md-reader-layout";
      layout.style.cssText = `display: flex; height: 100vh; width: 100vw; overflow: hidden; background-color: ${theme.page}; color: ${theme.ink}; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;`;
      const nav = document.createElement("nav");
      nav.style.cssText = `width: 300px; min-width: 300px; overflow-y: auto; padding: 24px; border-right: 1px solid ${theme.line}; background-color: ${theme.rail}; box-sizing: border-box;`;
      const title = document.createElement("h3");
      title.textContent = "Table of Contents";
      title.style.cssText = `margin-top: 0; margin-bottom: 16px; border-bottom: 1px solid ${theme.line}; padding-bottom: 12px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.5px; color: ${theme.muted};`;
      nav.appendChild(title);
      const links = document.createElement("div");
      links.style.cssText = "display: flex; flex-direction: column; gap: 10px; font-size: 14px;";
      nav.appendChild(links);
      const main = document.createElement("main");
      main.style.cssText = "flex: 1; overflow-y: auto; padding: 40px; box-sizing: border-box; scroll-behavior: smooth;";
      const article = document.createElement("div");
      article.className = "markdown-body";
      article.style.cssText = "max-width: 850px; margin: 0 auto; background-color: transparent !important;";
      article.innerHTML = marked.parse(markdown);
      main.appendChild(article);
      layout.appendChild(nav);
      layout.appendChild(main);
      document.body.style.margin = "0";
      document.body.style.overflow = "hidden";
      document.body.innerHTML = "";
      document.body.appendChild(layout);
      const headings = article.querySelectorAll("h1, h2, h3");
      headings.forEach((heading, index) => {
        if (!heading.id) heading.id = heading.textContent.toLowerCase().replace(/[\s\W-]+/g, "-");
        if (document.querySelectorAll(`[id="${heading.id}"]`).length > 1) heading.id = `${heading.id}-${index}`;
        const link = document.createElement("a");
        link.textContent = heading.textContent;
        link.href = `#${heading.id}`;
        const depth = parseInt(heading.tagName.substring(1));
        link.style.cssText = `margin-left: ${15 * (depth - 1)}px; color: ${theme.link}; text-decoration: none; display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer; transition: color 0.2s;`;
        link.onmouseover = () => (link.style.color = theme.hover);
        link.onmouseout = () => (link.style.color = theme.link);
        link.onclick = (event) => {
          event.preventDefault();
          heading.scrollIntoView({ behavior: "smooth", block: "start" });
        };
        links.appendChild(link);
      });
      if (headings.length === 0) {
        const note = document.createElement("div");
        note.textContent = "No headings found in this document.";
        note.style.cssText = `color: ${theme.muted}; font-style: italic; font-size: 13px;`;
        links.appendChild(note);
      }
    };
    document.head.appendChild(script);
  })();
}();
