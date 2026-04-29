import * as React from "react";
import Breadcrumbs from "@mui/material/Breadcrumbs";
import { useLocation, Link } from "react-router-dom";

export default function NavBreadcrumbs() {
  const location = useLocation();

  const [pathnames, setPathnames] = React.useState([]);
  const [currentLocation, setCurrentLocation] = React.useState("");

  React.useEffect(() => {
    setCurrentLocation(location.pathname.split("/")[1]);
  }, [location.pathname]);

  React.useEffect(() => {
    let navPaths = [
      "projects",
      "assignments",
      "payments",
      "members",
      "company",
      "account",
      "clients",
    ];

    if (navPaths.includes(currentLocation)) {
      setPathnames([{ text: "Home", to: "/" }]);
    } else if (currentLocation === "project") {
      setPathnames([
        { text: "Home", to: "/" },
        { text: "Projects", to: "/projects" },
      ]);
    } else if (currentLocation === "payment") {
      setPathnames([
        { text: "Home", to: "/" },
        { text: "Payments", to: "/payments" },
      ]);
    } else if (currentLocation === "assignment") {
      setPathnames([
        { text: "Home", to: "/" },
        { text: "Assignments", to: "/assignments" },
      ]);
    } else if (currentLocation === "client") {
      setPathnames([
        { text: "Home", to: "/" },
        { text: "Clients", to: "/clients" },
      ]);
    } else setPathnames([]);
  }, [currentLocation]);

  return (
    <Breadcrumbs aria-label="breadcrumb" sx={{ color: "white" }}>
      {pathnames.map((pathname, index) => {
        return (
          <Link
            key={index}
            style={{ color: "inherit", textDecoration: "none" }}
            to={pathname.to}
          >
            {pathname.text}
          </Link>
        );
      })}
    </Breadcrumbs>
  );
}
