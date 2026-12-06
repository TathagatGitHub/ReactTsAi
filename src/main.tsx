import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route } from "react-router";

import './index.css'
import Home from './pages/Home.tsx'
import Agent1Page from "./pages/Agent1Page";
import Agent2Page from "./pages/Agent2Page";

createRoot(document.getElementById('root')!).render(
  <StrictMode>
   <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
       <Route path="/agent1/:threadId" element={<Agent1Page />} />
        <Route path="/agent2/:threadId" element={<Agent2Page />} />
      </Routes>
    </BrowserRouter>

  </StrictMode>,
)
