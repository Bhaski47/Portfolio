import React, { useRef } from "react";
import { useInView } from "framer-motion";
import Cursor from './components/common/Cursor'
import Starfield from './components/feature/Starfield'
import Home from './slides/Home'
import About from './slides/About'
import Skills  from './slides/Skills'
import Works from './slides/Works'
import Contact from './slides/Contact'
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import styles from './styles/starfield.module.scss';

function App() {
  const chapters = useRef(null);
  const visible = useInView(chapters, { amount: 0.001 });

  return (
    <>
        <ToastContainer/>
        <Cursor />
        <Home />
        <div ref={chapters} className={styles.chapters} data-visible={visible}>
          <Starfield />
          <About />
          <Skills />
        </div>
        <Works />
        <Contact />
    </>
  );
}

export default App;
