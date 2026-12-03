/**
 * @name 🧩 Clipboard to code block
 * @category files
 * @description Escape clipboard text and copy a styled, collapsible code block back to the clipboard.
 * @tags code, html, clipboard
 * @traits offline, self-contained, no-cors, private-safe
 * @added 2026-10-17
 * @featured false
 */
void function(){javascript:(async()=>{try{const a=await navigator.clipboard.readText();if(!a)return void alert("Your clipboard is empty.");const b=a.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),c="code-snippet-"+Date.now();await navigator.clipboard.writeText(`      <style>        #${c} {          background-color: #2d2d2d;          color: #f1f1f1;          border-radius: 8px;          border: 1px solid #444;          font-family: 'SF Mono', 'Consolas', 'Courier New', monospace;          margin: 1.5em 0;          overflow: hidden;          display: flex;          flex-direction: column;                    max-height: 85vh; /* Overall max height for the component */
          color-scheme: light dark;
        }        #${c} .code-header {          display: flex;          justify-content: flex-end;          align-items: center;          background-color: #1e1e1e;          padding: 8px 12px;          border-bottom: 1px solid #444;          flex-shrink: 0;        }        #${c} .code-header button {          background-color: #555;          color: white;          border: none;          padding: 5px 12px;          margin-left: 8px;          cursor: pointer;          border-radius: 4px;          font-size: 13px;          font-family: inherit;          transition: background-color 0.2s;        }        #${c} .code-header button:hover {          background-color: #777;        }                #${c} pre {
          margin: 0;
          padding: 16px;
          overflow: auto; /* Adds scrollbars in any direction when needed */
          white-space: pre; /* Prevents long lines from wrapping */
          font-size: 14px;
        }
        @media (prefers-color-scheme: light) {
          #${c} { background-color: #f1efec; color: #111; border-color: #ccc; }
          #${c} .code-header { background-color: #e6e2d9; border-bottom-color: #ccc; }
          #${c} .code-header button { background-color: #d1cdc4; color: #111; }
          #${c} .code-header button:hover { background-color: #c3bfb5; }
        }      </style>      <div id="${c}">        <div class="code-header">          <button onclick="copyCode(this)">Copy</button>          <button onclick="downloadCode(this)">Download</button>        </div>        <pre><code>${b}</code></pre>      </div>      <script>        function copyCode(button) {          const snippet = button.closest('[id^="code-snippet-"]');          const code = snippet.querySelector('pre code').textContent;          navigator.clipboard.writeText(code).then(() => {            if (button.textContent === 'Copied!') return;            const originalText = button.textContent;            button.textContent = 'Copied!';            setTimeout(() => {              button.textContent = originalText;            }, 2000);          });        }        function downloadCode(button) {          const snippet = button.closest('[id^="code-snippet-"]');          const code = snippet.querySelector('pre code').textContent;          const blob = new Blob([code], { type: 'text/plain' });          const url = URL.createObjectURL(blob);          const a = document.createElement('a');          a.href = url;          a.download = 'prompt.txt';          document.body.appendChild(a);          a.click();          document.body.removeChild(a);          URL.revokeObjectURL(url);        }      <\/script>    `.trim()),alert("\u2705 Responsive HTML snippet copied to your clipboard!")}catch(a){console.error("Bookmarklet error:",a),alert("Could not process the request. Make sure you have granted clipboard permissions to the site.")}})()}();
