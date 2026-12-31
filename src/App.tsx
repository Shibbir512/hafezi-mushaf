import { MushafPage } from './components/MushafPage';
import { ThemeProvider } from './context/ThemeContext';

export function App() {
  return (
    <ThemeProvider>
      <MushafPage />
    </ThemeProvider>
  );
}

export default App;
