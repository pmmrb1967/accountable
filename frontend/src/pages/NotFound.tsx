import { Link } from "react-router";

export function NotFound() {
  return (
    <div className="panel" style={{ marginTop: 24 }}>
      <h1 className="panel-title">Page not found</h1>
      <p className="panel-sub">
        This address doesn't match any page in Accountable.
      </p>
      <Link to="/" className="btn btn-primary">
        Go to the dashboard
      </Link>
    </div>
  );
}
