import { TitleBar } from '../components/TitleBar';

export function App() {
  return (
    <div className="app">
      <TitleBar />
      <main className="app__body">
        <p className="app__placeholder">Carte du Comte Harebourg (à venir)</p>
      </main>
    </div>
  );
}
