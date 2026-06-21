"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import Navbar from "../components/Navbar";
import Home from "../components/Home";

export default function Page() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    const { data, error } = await supabase
      .from("articles") 
      .select("*");

    if (error) {
      console.log("Error fetching data:", error);
    } else {
      console.log("Fetched data:", data);
      setData(data);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <>
      <Navbar />
      <Home />

    </>
  );
}

