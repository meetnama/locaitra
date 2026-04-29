import { useState, useEffect } from "react";

function useBodyWidth() {
  const [screenWidth, setScreenWidth] = useState(
    typeof window !== "undefined" && window.innerWidth
  );

  useEffect(() => {
    const handleResize = () => {
      if (typeof window !== "undefined") {
        window.innerWidth > 899
          ? setScreenWidth(window.innerWidth - 240)
          : setScreenWidth(window.innerWidth);
      }
    };

    typeof window !== "undefined" &&
      window.addEventListener("resize", handleResize);

    return () => {
      typeof window !== "undefined" &&
        window.removeEventListener("resize", handleResize);
    };
  }, []);

  return screenWidth;
}

export default useBodyWidth;
