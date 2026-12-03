'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '../components/Navbar';
import styles from './NotFound.module.css';

// Shown for any URL that doesn't match a page
export default function NotFound() {
  const [theme, setTheme] = useState('light');

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') || 'light';
    setTheme(savedTheme);
    document.documentElement.setAttribute('data-theme', savedTheme);
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  return (
    <main className={styles.container}>
      <Navbar theme={theme} toggleTheme={toggleTheme} />
      <p className={styles.code}>404</p>
      <h1>No encontramos esta página</h1>
      <p>Puede que la dirección esté mal escrita o que la página ya no exista.</p>
      <Link href="/" className="btn btn-primary">Volver al inicio</Link>
    </main>
  );
}
