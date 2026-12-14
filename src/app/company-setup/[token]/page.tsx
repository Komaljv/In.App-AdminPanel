"use client";

import { useState, useEffect } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import {
  Eye, EyeOff, CheckCircle, AlertCircle,
  Building2, Hash, User, Mail, Lock, Globe
} from "lucide-react";
import { getInviteDetails, completeCompanyRegistration, getCompanyInviteDetails } from "@/lib/api";
import { COUNTRIES } from "@/lib/countries";
import Link from "next/link";
import styles from "./page.module.css";

interface FormData {
  companyName: string;
  fiscalNumber: string;
  masterName: string;
  userName: string;
  masterEmail: string;
  phoneNumber: string;
  password: string;
  confirmPassword: string;
  country: string;
}

export default function AcceptInvitePage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const token = params.token as string;
  const urlCompanyName = searchParams.get("companyName") || "";
    const urlEmail = searchParams.get("email") || "";

  const urlFiscalCode = searchParams.get("fiscalCode") || "";

  const [form, setForm] = useState<FormData>({
    companyName: urlCompanyName,
    fiscalNumber: urlFiscalCode,
    masterName: "Fred",
    userName: "",
    masterEmail: urlEmail,
    phoneNumber: "",
    password: "",
    confirmPassword: "",
    country: "",
  });
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const [verifying, setVerifying] = useState(true);
  const [inviteData, setInviteData] = useState<any>(null);

  // ... inside the component
useEffect(() => {
  const fetchDetails = async () => {
    if (!token) {
      setVerifying(false);
      return;
    }
    try {
      const response = await getCompanyInviteDetails(token);
      if (response.success && response.data) {
        const data = response.data as { companyName: string; email: string; fiscalCode?: string; masterName?: string };
        setForm(prev => ({
          ...prev,
          companyName: data.companyName,
          masterEmail: data.email,
          fiscalNumber: data.fiscalCode || "",
          masterName: "Fred",
        }));
      } else {
        setError(response.error || "Invalid or expired invitation link.");
      }
    } catch (error) {
      console.error("Failed to load invite details:", error);
      setError("Failed to load invite details.");
    } finally {
      setVerifying(false);
    }
  };
  fetchDetails();
}, [token]);

  const set = (key: keyof FormData) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setError("");
  };

  const handleVatChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setForm((f) => ({ ...f, fiscalNumber: val }));
    setFieldErrors((prev) => ({ ...prev, fiscalNumber: "" }));
    
    if (val.trim()) {
      const vatClean = val.replace(/[\s\-]/g, "");
      if (!/^[a-zA-Z0-9]*$/.test(vatClean)) {
        setError("VAT number can only contain letters and numbers.");
      } else if (vatClean.length > 0 && vatClean.length < 5) {
        setError("VAT number must be at least 5 characters.");
      } else if (vatClean.length > 20) {
        setError("VAT number cannot exceed 20 characters.");
      } else if (!/[0-9]/.test(vatClean)) {
        setError("VAT number must contain numbers.");
      } else {
        setError("");
      }
    } else {
      setError("");
    }
  };

  const getStrength = (pwd: string) => {
    if (!pwd) return 0;
    let score = 0;
    if (pwd.length >= 8) score++;
    if (/[A-Z]/.test(pwd)) score++;
    if (/[0-9]/.test(pwd)) score++;
    if (/[^A-Za-z0-9]/.test(pwd)) score++;
    return score;
  };

  const strength = getStrength(form.password);
  const strengthLabel = ["", "Weak", "Fair", "Good", "Strong"][strength];
  const strengthColor = ["", "#ef4444", "#f59e0b", "#06b6d4", "#10b981"][strength];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const errors: Record<string, string> = {};

    if (!form.userName.trim()) {
      errors.userName = "Full name is required.";
    }

    if (!form.fiscalNumber.trim()) {
      errors.fiscalNumber = "VAT number is required.";
    } else {
      const vatClean = form.fiscalNumber.replace(/[\s\-]/g, "");
      if (!/^[a-zA-Z0-9]{5,20}$/.test(vatClean) || !/[0-9]/.test(vatClean)) {
        errors.fiscalNumber = "Valid VAT number required (5-20 chars, with numbers).";
      }
    }

    if (!form.country) {
      errors.country = "Please select a location.";
    }

    if (!form.password) {
      errors.password = "Password is required.";
    } else if (form.password.length < 8) {
      errors.password = "Password must be at least 8 characters.";
    }

    if (!form.confirmPassword) {
      errors.confirmPassword = "Confirm password is required.";
    } else if (form.password && form.password !== form.confirmPassword) {
      errors.confirmPassword = "Passwords do not match.";
    }

    if (!form.masterEmail.trim()) {
      setError("Email is required.");
    }

    if (form.phoneNumber) {
      const phoneClean = form.phoneNumber.replace(/[\s\-()]/g, "");
      if (!/^\+?[0-9]{7,15}$/.test(phoneClean)) {
        errors.phoneNumber = "Please enter a valid phone number (7-15 digits).";
      }
    }

    if (Object.keys(errors).length > 0 || !form.masterEmail.trim()) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});

    setLoading(true);
    const res = await completeCompanyRegistration(token, form.password, {
      name: form.userName,
      email: form.masterEmail,
      phoneNumber: form.phoneNumber,
      country: form.country,
      companyName: form.companyName,
      fiscalCode: form.fiscalNumber,
    });
    setLoading(false);

    if (res.success) {
      setSuccess(true);
    } else {
      setError(res.error || "Failed to complete registration.");
    }
  };

  if (verifying) {
    return (
      <div className={styles.page}>
        <div className={styles.formSide}>
          <div className={styles.formWrapper}>
            <div className={styles.loadingState}>
              <span className="spinner" style={{ width: 36, height: 36 }} />
              <p>Verifying invitation...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className={styles.page}>
        <div className={styles.brandSide}>
          <div className={styles.brandContent}>
            <div className={styles.brandBadge}>
              <div className={styles.brandBadgeDot} />
              Setup Complete
            </div>
            <h1 className={styles.brandTitle}>
              <span>Account</span>
              Ready <em>Now</em>
            </h1>
            <p className={styles.brandSubtitle}>
              Your administrative access has been provisioned. You can now access all features.
            </p>
          </div>
        </div>

        <div className={styles.formSide}>
          <div className={styles.formWrapper}>
            <div className={styles.successState}>
              <div className={styles.successIcon}><CheckCircle size={44} /></div>
              <h1 className={styles.successTitle}>Account Created!</h1>
              <p className={styles.successText}>
                Welcome <strong>{form.masterName || form.masterEmail}</strong>! Your account has been set up successfully.
              </p>
              <div className={styles.loginHint}>
                You can now log in to access your account.
              </div>
              <Link href="/login" className="btn btn-primary" style={{ marginTop: "24px", width: "100%", textAlign: "center", textDecoration: "none" }}>
                Go to Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {/* ── Logo badge — floating for mobile ── */}
      <div className={styles.logoBadge}>
        <img src="/brand/fred_logo.png" alt="Fred" style={{ objectFit: 'contain' }} />
      </div>

      {/* ── Brand Side (Left) ── */}
      <div className={styles.brandSide}>
        <div className={styles.brandContent}>
          <div className={styles.brandBadge}>
            <div className={styles.brandBadgeDot} />
            Secure Onboarding
          </div>
          <h1 className={styles.brandTitle}>
            <span>Join the</span>
            Fred <em>Team</em>
          </h1>
          <p className={styles.brandSubtitle}>
            Complete your registration to start managing your digital ecosystem with precision and ease.
          </p>
        </div>
      </div>

      {/* ── Form Side (Right) ── */}
      <div className={styles.formSide}>
       

        <div className={styles.formWrapper}>
          {/* Header */}
          <div className={styles.logo}>
            <div className={styles.logoIcon}>
              <img src="/brand/FRED_ADM_logo.png" alt="Fred" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            {/* <div>
              <p className={styles.logoLabel}>Fred</p>
              <p className={styles.logoSub}>Accept Invitation</p>
            </div> */}
          </div>

          {/* Invited Banner */}
          {/* {(form.companyName || inviteData?.companyName) && (
            <div className={styles.inviteBanner}>
              <Building2 size={18} />
              <div>
                <p className={styles.inviteBannerText}>Invitation to join</p>
                <p className={styles.inviteBannerCompany}>{form.companyName || inviteData?.companyName}</p>
              </div>
            </div>
          )} */}

      
          <h1 className={styles.title}>Create Account</h1>
          <p className={styles.subtitle}>Fill in your details to complete registration</p>

          <form onSubmit={handleSubmit} noValidate className={styles.form}>
            <div className={styles.formGrid}>
              {/* Row 1, Col 1: Company Name */}
              <div className={`${styles.fieldGroup} ${styles.readOnly}`}>
                <div className={styles.fieldIcon}><Building2 size={18} /></div>
                <input
                  id="company-name"
                  type="text"
                  className={styles.fieldInput}
                  placeholder="Company name"
                  value={form.companyName}
                  readOnly
                />
              </div>

              {/* Row 1, Col 2: VAT N° */}
              <div className={styles.fieldWrapper}>
                <div className={`${styles.fieldGroup} ${fieldErrors.fiscalNumber ? styles.fieldGroupError : ""}`}>
                  <div className={styles.fieldIcon}><Hash size={18} /></div>
                  <input
                    id="fiscal-number"
                    type="text"
                    className={styles.fieldInput}
                    placeholder="VAT N° *"
                    value={form.fiscalNumber}
                    onChange={handleVatChange}
                  />
                </div>
                {fieldErrors.fiscalNumber && <span className={styles.fieldErrorText}>{fieldErrors.fiscalNumber}</span>}
              </div>

              {/* Row 2, Col 1: Master Name */}
              <div className={`${styles.fieldGroup} ${styles.readOnly}`}>
                <div className={styles.fieldIcon}><Building2 size={18} /></div>
                <input
                  id="master-name"
                  type="text"
                  className={styles.fieldInput}
                  placeholder="Master name"
                  value={form.masterName}
                  readOnly
                />
              </div>

              {/* Row 2, Col 2: Your Full Name */}
              <div className={styles.fieldWrapper}>
                <div className={`${styles.fieldGroup} ${fieldErrors.userName ? styles.fieldGroupError : ""}`}>
                  <div className={styles.fieldIcon}><User size={18} /></div>
                  <input
                    id="user-name"
                    type="text"
                    className={styles.fieldInput}
                    placeholder="Your Full Name"
                    value={form.userName}
                    onChange={(e) => {
                      setFieldErrors((prev) => ({ ...prev, userName: "" }));
                      set("userName")(e);
                    }}
                  />
                </div>
                {fieldErrors.userName && <span className={styles.fieldErrorText}>{fieldErrors.userName}</span>}
              </div>

              {/* Row 3, Col 1: Master Email */}
              <div className={`${styles.fieldGroup} ${styles.readOnly}`}>
                <div className={styles.fieldIcon}><Mail size={18} /></div>
                <input
                  id="master-email"
                  type="email"
                  className={styles.fieldInput}
                  placeholder="Master email"
                  value={form.masterEmail}
                  readOnly
                />
              </div>

              {/* Row 3, Col 2: Location */}
              <div className={styles.fieldWrapper}>
                <div className={`${styles.fieldGroup} ${fieldErrors.country ? styles.fieldGroupError : ""}`}>
                  <div className={styles.fieldIcon}><Globe size={18} /></div>
                  <select
                    id="country"
                    className={`${styles.fieldInput} ${styles.selectInput}`}
                    value={form.country}
                    onChange={(e) => {
                      setFieldErrors((prev) => ({ ...prev, country: "" }));
                      set("country")(e);
                    }}
                  >
                    <option value="">Select Location</option>
                    {COUNTRIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                {fieldErrors.country && <span className={styles.fieldErrorText}>{fieldErrors.country}</span>}
              </div>

              {/* Row 4, Col 1: Password */}
              <div className={styles.credentialCol}>
                <div className={`${styles.fieldGroup} ${fieldErrors.password ? styles.fieldGroupError : ""}`}>
                  <div className={styles.fieldIcon}><Lock size={18} /></div>
                  <div className={styles.inputWrap}>
                    <input
                      id="new-password"
                      type={showPwd ? "text" : "password"}
                      className={styles.fieldInput}
                      placeholder="Password"
                      value={form.password}
                      onChange={(e) => {
                        setFieldErrors((prev) => ({ ...prev, password: "" }));
                        set("password")(e);
                      }}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className={styles.eyeInline}
                      onClick={() => setShowPwd(!showPwd)}
                      aria-label="Toggle password visibility"
                    >
                      {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Password strength */}
                {fieldErrors.password && <span className={styles.fieldErrorText}>{fieldErrors.password}</span>}
                {form.password ? (
                  <div className={styles.strengthBar}>
                    <div className={styles.strengthTrack}>
                      {[1, 2, 3, 4].map((i) => (
                        <div
                          key={i}
                          className={styles.strengthSegment}
                          style={{ background: i <= strength ? strengthColor : "rgba(255, 255, 255, 0.2)" }}
                        />
                      ))}
                    </div>
                    <span className={styles.strengthLabel} style={{ color: strengthColor }}>{strengthLabel}</span>
                  </div>
                ) : (
                  <div className={styles.helperPlaceholder} />
                )}
              </div>

              {/* Row 4, Col 2: Confirm Password */}
              <div className={styles.credentialCol}>
                <div className={`${styles.fieldGroup} ${fieldErrors.confirmPassword ? styles.fieldGroupError : ""}`}>
                  <div className={styles.fieldIcon}><Lock size={18} /></div>
                  <div className={styles.inputWrap}>
                    <input
                      id="confirm-password"
                      type={showConfirm ? "text" : "password"}
                      className={styles.fieldInput}
                      placeholder="Confirm password"
                      value={form.confirmPassword}
                      onChange={(e) => {
                        setFieldErrors((prev) => ({ ...prev, confirmPassword: "" }));
                        set("confirmPassword")(e);
                      }}
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      className={styles.eyeInline}
                      onClick={() => setShowConfirm(!showConfirm)}
                      aria-label="Toggle confirm password visibility"
                    >
                      {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {/* Password match indicator */}
                {fieldErrors.confirmPassword && <span className={styles.fieldErrorText}>{fieldErrors.confirmPassword}</span>}
                {form.confirmPassword ? (
                  <div className={styles.strengthBar}>
                    <span
                      className={styles.matchIndicator}
                      style={{
                        color: form.password === form.confirmPassword ? "#10b981" : "#ef4444",
                      }}
                    >
                      {form.password === form.confirmPassword ? "✓ Passwords match" : "✗ Passwords do not match"}
                    </span>
                  </div>
                ) : (
                  <div className={styles.helperPlaceholder} />
                )}
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className={styles.errorBox}>
                <AlertCircle size={18} /> {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={loading}
              id="complete-setup-btn"
            >
              {loading ? (
                <span className="spinner" />
              ) : (
                <>
                  Complete Setup
                  <CheckCircle size={18} />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
