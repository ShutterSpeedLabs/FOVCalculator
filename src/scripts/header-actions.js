/* Header actions that make sense on every page: share the current URL and
   print / save as PDF. The CSV export stays on the calculator, where the
   range matrix lives (its button is only rendered there). */
import { toast } from './toast.js';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* clipboard permission denied → fall back to a hidden textarea */
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const copied = document.execCommand('copy');
      ta.remove();
      return copied;
    } catch {
      return false;
    }
  }
}

const share = document.getElementById('share-button');
if (share) {
  share.addEventListener('click', async () => {
    const url = window.location.href;
    if (await copyText(url)) toast('Link copied to clipboard');
    else window.prompt('Copy this link:', url);
  });
}

const pdf = document.getElementById('export-pdf');
if (pdf) pdf.addEventListener('click', () => window.print());
