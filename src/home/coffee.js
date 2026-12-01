/*
 * The conversion. Instead of a formal inquiry form, visitors order a coffee:
 * pick a brew from the house menu (each one a real stage of an engagement),
 * say how and when they would like it, and send. The order arrives on Scott's
 * WhatsApp already written, so nobody has to compose a cold message.
 */
import { BREWS, SETTINGS, TIMINGS, orderMessage } from "../lib/coffee.js";
import { whatsappLink } from "../lib/contact.js";

export function initOrder() {
  const form = document.getElementById("order");
  if (!form) return;
  const name = form.querySelector(".slip-name");
  const stage = form.querySelector(".slip-stage");
  const out = document.getElementById("order-message");
  const send = document.getElementById("order-send");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let typing = 0;

  const pick = (list, field) => list.find((x) => x.id === form.elements[field].value) ?? list[0];

  const render = (animate) => {
    const brew = pick(BREWS, "brew");
    const message = orderMessage(brew, pick(SETTINGS, "setting"), pick(TIMINGS, "timing"));
    name.textContent = brew.name;
    stage.textContent = brew.stage;
    send.href = whatsappLink(message);

    // The slip re-types the message like a terminal, quickly enough never to be in the way.
    clearInterval(typing);
    if (!animate || reduced) {
      out.textContent = message;
      return;
    }
    let k = Math.max(0, commonPrefix(out.textContent, message));
    typing = setInterval(() => {
      k = Math.min(message.length, k + 3);
      out.textContent = message.slice(0, k);
      if (k >= message.length) clearInterval(typing);
    }, 12);
  };

  form.addEventListener("change", () => render(true));
  form.addEventListener("submit", (e) => e.preventDefault());
  render(false);
}

function commonPrefix(a, b) {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
}
