/**
 * Runs before React. The browser offers installing only once, often while the
 * login page is still open, so the offer is kept for the button to use later.
 */
export const KEEP_INSTALL_PROMPT = `
addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.installPrompt=e;dispatchEvent(new Event("installprompt"))});
addEventListener("appinstalled",function(){window.installPrompt=null;dispatchEvent(new Event("installprompt"))});`;
