// Kleine HTML-Bausteine, die mehrere Ansichten nutzen.
import { ic } from './icons.js';
import { esc, thumb, subOf } from './util.js';

export const pageHead = (title, right = '') =>
  '<div class="hd"><button class="ib" type="button" data-back aria-label="Zurück">' + ic('back', 24) + '</button><span>' + esc(title) + '</span><small>' + esc(right) + '</small></div>';

export const skeleton = (n = 4) => '<div class="skel"></div>'.repeat(n);

export const emptyMsg = text => '<p class="empty">' + esc(text) + '</p>';

// Eine Listenzeile für Titel oder Folge. trailing ist fertiges HTML (z. B. Dauer oder Plus-Knopf).
export function itemRow(item, { trailing = '', cls = '', tag = 'div', attrs = '' } = {}) {
  return '<' + tag + ' class="li ' + cls + '" ' + attrs + '><div class="th">' + thumb(item) + '</div><div class="tx"><b>' + esc(item.name) +
    '</b><span class="s">' + esc(subOf(item)) + '</span></div>' + trailing + '</' + tag + '>';
}
