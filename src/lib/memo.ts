// `memo` minimal pour Preact natif (sans preact/compat) : le composant n'est re-rendu que si une
// prop change (comparaison superficielle). Importer celui de compat ramènerait toute la couche
// de compatibilité React (~1 µs de plus par élément à chaque rendu).
import { Component, h, type FunctionComponent } from 'preact';

const shallowEqual = (a: Record<string, unknown>, b: Record<string, unknown>): boolean => {
  for (const k in a) if (k !== 'children' && a[k] !== b[k]) return false;
  for (const k in b) if (!(k in a)) return false;
  return true;
};

export function memo<P extends object>(fn: FunctionComponent<P>): FunctionComponent<P> {
  class Memo extends Component<P> {
    shouldComponentUpdate(next: P) {
      return !shallowEqual(this.props as Record<string, unknown>, next as Record<string, unknown>);
    }
    render(props: P) {
      return h(fn, props);
    }
  }
  return Memo as unknown as FunctionComponent<P>;
}
