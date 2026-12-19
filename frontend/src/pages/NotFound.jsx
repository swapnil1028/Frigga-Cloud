import { Link } from "react-router-dom";
import Button from "../components/Button";

export default function NotFound() {
  return (
    <div className="not-found">
      <h1>404</h1>
      <p>The page you are looking for does not exist or was moved.</p>
      <Link to="/dashboard" style={{ textDecoration: "none" }}>
        <Button type="button">Return to Dashboard</Button>
      </Link>
    </div>
  );
}
