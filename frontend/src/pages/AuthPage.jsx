import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { Activity, ExternalLink, Eye, EyeOff, Moon, Sun } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import Button from "../components/Button";
import Input from "../components/Input";

export default function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { user, login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const update = (event) => setForm({ ...form, [event.target.name]: event.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErrors({});
    setSubmitError("");
    try {
      const body = isRegister ? form : { email: form.email, password: form.password };
      await (isRegister ? register(body) : login(body));
      navigate("/dashboard");
    } catch (error) {
      setSubmitError(error.message);
      const fieldErrors = {};
      error.details?.forEach((detail) => {
        fieldErrors[detail.field] = detail.message;
      });
      setErrors(fieldErrors);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-topbar">
        <button
          className="icon-button"
          type="button"
          aria-label="Toggle theme"
          onClick={toggleTheme}
        >
          {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
        </button>
      </div>

      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          <span className="brand-mark">
            <Activity size={18} />
          </span>
          <span>PulseWatch</span>
        </div>
        <h1>{isRegister ? "Create an account" : "Welcome back"}</h1>
        <p>
          {isRegister
            ? "Start monitoring your APIs and websites in seconds."
            : "Sign in to view your services and incident timeline."}
        </p>
        {submitError && <div className="alert-error">{submitError}</div>}
        {isRegister && (
          <Input
            id="name"
            name="name"
            label="Full name"
            placeholder="Alex Rivera"
            value={form.name}
            onChange={update}
            error={errors.name}
            required
          />
        )}
        <Input
          id="email"
          name="email"
          label="Email address"
          type="email"
          placeholder="you@company.com"
          value={form.email}
          onChange={update}
          error={errors.email}
          required
        />
        <Input
          id="password"
          name="password"
          label="Password"
          type={showPassword ? "text" : "password"}
          placeholder={isRegister ? "Minimum 8 characters" : "Enter your password"}
          value={form.password}
          onChange={update}
          error={errors.password}
          suffix={
            <button
              type="button"
              className="input-suffix-btn"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword((prev) => !prev)}
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          }
          required
        />
        <Button type="submit" loading={loading}>
          {isRegister ? "Create account" : "Sign in"}
        </Button>
        <div className="auth-link">
          {isRegister ? "Already have an account?" : "New to PulseWatch?"}{" "}
          <Link to={isRegister ? "/login" : "/register"}>
            {isRegister ? "Sign in" : "Create account"}
          </Link>
        </div>
        <div className="auth-footer-link">
          <Link to="/status">
            <ExternalLink size={13} /> View public status page
          </Link>
        </div>
      </form>
    </div>
  );
}
