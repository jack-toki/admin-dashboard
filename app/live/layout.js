import './live.css';

export const metadata = {
  title: 'Toki — Live client results',
  description: 'Anonymised, live automation results from real Toki clients.',
  robots: { index: false, follow: false },
};

export default function LiveLayout({ children }) {
  return children;
}
