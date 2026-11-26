"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Folder,
  FileText,
  MessageSquare,
  Share2,
  Database,
  Clock,
  Grid,
  Layers,
  LogIn,
  MailX,
  MailCheck,
  ExternalLink,
  Download,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { getUserAnalytics, impersonateUser, revokeUserEmail, type User } from "@/lib/api";
import { useToast } from "@/lib/toast-context";
import ConfirmDialog from "@/components/confirm-dialog/ConfirmDialog";
import AssignEmailModal from "@/components/assign-email-modal/AssignEmailModal";
import styles from "./page.module.css";
import { Table, type Column } from "@/components/ui/Table/Table";

interface AnalyticsData {
  profile: {
    id: string;
    companyId: string;
    name: string;
    email: string;
    createdAt: string;
    isActive: boolean;
    isInvited: boolean;
    phone: string | null;
    country: string | null;
    profileImage: string | null;
    role: {
      id: string;
      name: string;
      isDefault: boolean;
    };
    company: {
      id: string;
      name: string;
      fiscalCode: string | null;
      createdAt: string;
    };
  };
  stats: {
    totalDocumentsUploaded: number;
    totalDocumentsSize: number;
    totalCategoriesCreated: number;
    totalCompanyFolders: number;
    totalMessagesSent: number;
    totalShares: number;
  };
  categoryStats: Array<{
    categoryId: string;
    categoryName: string;
    count: number;
    totalSize: number;
  }>;
  folderStats: Array<{
    folderId: string | null;
    folderName: string;
    count: number;
    totalSize: number;
  }>;
  uploadedDocuments: Array<{
    id: string;
    fileName: string;
    fileKey: string;
    fileUrl: string | null;
    mimeType: string;
    fileSize: number;
    createdAt: string;
    category: {
      id: string;
      name: string;
    };
    folder: {
      id: string;
      name: string;
    } | null;
  }>;
  loginHistory: Array<{
    id: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: string;
  }>;
}

export default function UserAnalyticsPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const { user: authUser, impersonate } = useAuth();
  const { showToast } = useToast();

  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [docSearch, setDocSearch] = useState("");
  const [expandedFolder, setExpandedFolder] = useState<string | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [isAssignEmailOpen, setIsAssignEmailOpen] = useState(false);

  const loginHistoryColumns = React.useMemo<Column<any>[]>(() => [
    {
      key: "createdAt",
      header: "Date & Time",
      render: (log) => <span className={styles.dateCell}>{new Date(log.createdAt).toLocaleString()}</span>
    },
    {
      key: "ipAddress",
      header: "IP Address",
      render: (log) => log.ipAddress || "—"
    },
    {
      key: "userAgent",
      header: "Device / Browser",
      render: (log) => (
        <span className={styles.listItemSub} title={log.userAgent || ""}>
          {(log.userAgent && log.userAgent.length > 60) ? log.userAgent.substring(0, 60) + "..." : (log.userAgent || "—")}
        </span>
      )
    }
  ], []);

  const fetchAnalytics = useCallback(async () => {
    if (!authUser?.token || !id) return;
    setLoading(true);
    setError("");

    const res = await getUserAnalytics(id, authUser.token);
    setLoading(false);

    if (res.success && res.data) {
      setData(res.data);
    } else {
      const errMsg = res.error || "Failed to fetch user analytics";
      setError(errMsg);
      showToast(errMsg, "error");
    }
  }, [authUser?.token, id, showToast]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  const formatBytes = (bytes: number, decimals = 2) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  const handleExportCSV = () => {
    if (!data) return;
    
    // Create CSV content
    let csv = "Section,Metric,Value\n";
    csv += `Profile,Name,${data.profile.name}\n`;
    csv += `Profile,Email,${data.profile.email}\n`;
    csv += `Profile,Role,${data.profile.role?.name}\n`;
    csv += `Stats,Total Uploads,${data.stats.totalDocumentsUploaded}\n`;
    csv += `Stats,Total Size,${formatBytes(data.stats.totalDocumentsSize)}\n`;
    csv += `Stats,Folders Created,${data.stats.totalCompanyFolders}\n`;
    csv += `Stats,Categories Created,${data.stats.totalCategoriesCreated}\n`;
    csv += `Stats,Messages Sent,${data.stats.totalMessagesSent}\n`;
    csv += `Stats,Links Shared,${data.stats.totalShares}\n`;

    csv += "\nUploaded Documents\nFilename,Category,Folder,Size,Date\n";
    data.uploadedDocuments.forEach(doc => {
      csv += `"${doc.fileName}","${doc.category.name}","${doc.folder?.name || ''}","${formatBytes(doc.fileSize)}","${new Date(doc.createdAt).toLocaleDateString()}"\n`;
    });

    csv += "\nLogin History\nDate,IP Address,Device/Browser\n";
    data.loginHistory.forEach(log => {
      csv += `"${new Date(log.createdAt).toLocaleString()}","${log.ipAddress || ''}","${log.userAgent || ''}"\n`;
    });

    // Download file
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `${data.profile.name.replace(/\s+/g, '_')}_analysis.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleImpersonate = async () => {
    if (!authUser?.token || !id) return;
    try {
      const res = await impersonateUser(id, authUser.token);
      if (res.success && res.data) {
        const payload = res.data as any;
        const targetUser = payload.user || payload;
        const userData = {
          id: targetUser.id || id,
          companyId: targetUser.companyId || data?.profile?.companyId || authUser.companyId,
          name: targetUser.name || data?.profile?.name || "User",
          email: targetUser.email || data?.profile?.email || "",
          roleId: targetUser.roleId || data?.profile?.role?.id || "",
          role: targetUser.role?.name || targetUser.role || data?.profile?.role?.name || "USER",
        };
        showToast(`Now viewing as ${userData.name}`, "success");
        impersonate(payload.accessToken, userData);
        router.push("/dashboard");
      } else {
        showToast(res.error || "Failed to view as user", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Failed to view as user", "error");
    }
  };

  const handleRevokeEmail = async () => {
    if (!authUser?.token || !id) return;
    setIsRevoking(true);
    try {
      const res = await revokeUserEmail(id, authUser.token);
      if (res.success && res.data) {
        showToast("User access revoked and email detached successfully", "success");
        setData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            profile: {
              ...prev.profile,
              email: res.data?.email || prev.profile.email,
              isActive: res.data?.isActive !== undefined ? res.data.isActive : false,
            },
          };
        });
      } else {
        showToast(res.error || "Failed to revoke user access", "error");
      }
    } catch (err: any) {
      showToast(err.message || "Failed to revoke user access", "error");
    } finally {
      setIsRevoking(false);
      setConfirmOpen(false);
    }
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <div className={styles.loaderWrapper}>
          <span className="spinner" />
          <p>Loading user analysis data...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className={styles.page}>
        <div className={styles.backHeader}>
          <button className={styles.backBtn} onClick={() => router.back()}>
            <ArrowLeft size={16} />
          </button>
          <div>
            <h1 className={styles.title}>Error Loading Analytics</h1>
            <p className={styles.subtitle}>{error || "User data is unavailable."}</p>
          </div>
        </div>
      </div>
    );
  }

  const { profile, stats, categoryStats, folderStats, uploadedDocuments, loginHistory } = data;

  const filteredDocs = (uploadedDocuments || []).filter((doc) =>
    doc.fileName.toLowerCase().includes(docSearch.toLowerCase())
  );

  return (
    <div className={styles.page}>
      {/* Header */}
      <div className={styles.backHeader}>
        <button className={styles.backBtn} onClick={() => router.back()} title="Back to Users">
          <ArrowLeft size={16} />
        </button>
        <div>
          <h1 className={styles.title}>{profile.name}'s Analysis</h1>
          <p className={styles.subtitle}>Detailed activity & document usage overview</p>
        </div>
        <div style={{ marginLeft: "auto", display: "flex", gap: "var(--space-3)", alignItems: "center" }}>
          {!profile.email?.startsWith("revoked_") ? (
            <button
              className="btn btn-outline"
              style={{ color: "var(--color-danger, #ef4444)", borderColor: "rgba(239, 68, 68, 0.4)" }}
              onClick={() => setConfirmOpen(true)}
              title="Revoke user access and detach email address"
            >
              <MailX size={16} style={{ marginRight: 6 }} />
              Revoke Email
            </button>
          ) : (
            <>
              <span className="badge badge-warning" style={{ padding: "6px 12px", fontSize: "0.8rem" }}>
                Email Detached (Revoked)
              </span>
              <button
                className="btn btn-primary"
                onClick={() => setIsAssignEmailOpen(true)}
                title="Assign a new email address to this profile"
              >
                <MailCheck size={16} style={{ marginRight: 6 }} />
                Assign New Email
              </button>
            </>
          )}
          <button className="btn btn-outline" onClick={handleImpersonate} title="View as User">
            <LogIn size={16} style={{ marginRight: 6 }} />
            View as User
          </button>
          <button className="btn btn-ghost" onClick={handleExportCSV}>
            <Database size={16} style={{ marginRight: 6 }} />
            Export CSV
          </button>
        </div>
      </div>

      <div className={styles.topGrid}>
        {/* Profile Card */}
        <div className={`${styles.card} ${styles.profileCard}`}>
          <div className={styles.profileCard}>
            <div className={styles.profileAvatar}>
              {profile.name?.charAt(0).toUpperCase() || "U"}
            </div>
            <h2 className={styles.profileName}>{profile.name}</h2>
            <p className={styles.profileEmail}>{profile.email}</p>

            <div className={styles.profileMeta}>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Role</span>
                <span className="badge badge-info">{profile.role?.name || "Member"}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Status</span>
                {profile.email?.startsWith("revoked_") ? (
                  <span className="badge badge-warning">Revoked</span>
                ) : profile.isInvited ? (
                  <span className="badge badge-warning">Pending</span>
                ) : (
                  <span className={`badge ${profile.isActive ? "badge-success" : "badge-danger"}`}>
                    {profile.isActive ? "Active" : "Inactive"}
                  </span>
                )}
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Company</span>
                <span className={styles.metaValue}>{profile.company?.name || "—"}</span>
              </div>
              <div className={styles.metaItem}>
                <span className={styles.metaLabel}>Joined</span>
                <span className={styles.metaValue}>
                  {profile.createdAt ? new Date(profile.createdAt).toLocaleDateString() : "—"}
                </span>
              </div>
              {profile.phone && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Phone</span>
                  <span className={styles.metaValue}>{profile.phone}</span>
                </div>
              )}
              {profile.country && (
                <div className={styles.metaItem}>
                  <span className={styles.metaLabel}>Country</span>
                  <span className={styles.metaValue}>{profile.country}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className={styles.statsGrid}>
          <div className={styles.statBox}>
            <div className={styles.statHeader}>
              <span className={styles.statTitle}>Uploaded Files</span>
              <FileText size={16} />
            </div>
            <div className={styles.statVal}>{stats.totalDocumentsUploaded}</div>
          </div>

          <div className={styles.statBox}>
            <div className={styles.statHeader}>
              <span className={styles.statTitle}>Storage Used</span>
              <Database size={16} />
            </div>
            <div className={styles.statVal}>{formatBytes(stats.totalDocumentsSize)}</div>
          </div>

          <div className={styles.statBox}>
            <div className={styles.statHeader}>
              <span className={styles.statTitle}>Storage Pending</span>
              <Database size={16} />
            </div>
            {/* Using a hardcoded 5GB limit as an example. Adjust STORAGE_LIMIT as needed. */}
            <div className={styles.statVal}>
              {formatBytes(Math.max(0, (5 * 1024 * 1024 * 1024) - stats.totalDocumentsSize))}
            </div>
          </div>

          <div className={styles.statBox}>
            <div className={styles.statHeader}>
              <span className={styles.statTitle}>Folders Created</span>
              <Folder size={16} />
            </div>
            <div className={styles.statVal}>{stats.totalCompanyFolders}</div>
          </div>

          <div className={styles.statBox}>
            <div className={styles.statHeader}>
              <span className={styles.statTitle}>Categories Created</span>
              <Layers size={16} />
            </div>
            <div className={styles.statVal}>{stats.totalCategoriesCreated}</div>
          </div>

          <div className={styles.statBox}>
            <div className={styles.statHeader}>
              <span className={styles.statTitle}>Messages Sent</span>
              <MessageSquare size={16} />
            </div>
            <div className={styles.statVal}>{stats.totalMessagesSent}</div>
          </div>

          <div className={styles.statBox}>
            <div className={styles.statHeader}>
              <span className={styles.statTitle}>Shared Links</span>
              <Share2 size={16} />
            </div>
            <div className={styles.statVal}>{stats.totalShares}</div>
          </div>
        </div>
      </div>

      {/* Details Grid */}
      <div className={styles.detailsGrid}>
        {/* Left Column: Folders & Categories */}
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
          {/* Folders Breakdown */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>
              <Folder size={18} />
              Folder Activity
            </h3>
            {folderStats.length === 0 ? (
              <p className={styles.noData}>No folders uploaded to yet.</p>
            ) : (
              <div className={styles.list}>
                {folderStats.map((f, idx) => {
                  const folderKey = f.folderId || "root";
                  const isExpanded = expandedFolder === folderKey;
                  const folderFiles = (uploadedDocuments || []).filter(
                    (doc) => (doc.folder?.id || null) === f.folderId
                  );
                  return (
                    <div key={idx} className={styles.listItemWrapper}>
                      <div
                        className={styles.listItem}
                        onClick={() => setExpandedFolder(isExpanded ? null : folderKey)}
                        style={{ cursor: "pointer", border: "none", background: "none" }}
                      >
                        <div>
                          <p className={styles.listItemText}>{f.folderName}</p>
                          <p className={styles.listItemSub}>{formatBytes(f.totalSize)} uploaded</p>
                        </div>
                        <span className={styles.listItemBadge}>{f.count} files</span>
                      </div>
                      {isExpanded && (
                        <div className={styles.nestedFileList}>
                          {folderFiles.length === 0 ? (
                            <p className={styles.noData} style={{ padding: "var(--space-2) 0" }}>No files in this folder.</p>
                          ) : (
                            folderFiles.map((doc) => (
                              <div key={doc.id} className={styles.nestedFileItem} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                  <FileText size={14} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                                  {doc.fileUrl ? (
                                    <a
                                      href={doc.fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={styles.nestedFileLink}
                                      title="Open original document"
                                    >
                                      {doc.fileName}
                                    </a>
                                  ) : (
                                    <span style={{ fontSize: '0.85rem' }}>{doc.fileName}</span>
                                  )}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                  <span className={styles.nestedFileSize}>{formatBytes(doc.fileSize)}</span>
                                  {doc.fileUrl && (
                                    <a
                                      href={doc.fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Open in new tab"
                                      style={{ color: 'var(--color-primary)', display: 'inline-flex', alignItems: 'center' }}
                                    >
                                      <ExternalLink size={13} />
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Category Breakdown */}
          <div className={styles.card}>
            <h3 className={styles.sectionTitle}>
              <Grid size={18} />
              Category Breakdown
            </h3>
            {categoryStats.length === 0 ? (
              <p className={styles.noData}>No categorized uploads found.</p>
            ) : (
              <div className={styles.list}>
                {categoryStats.map((c, idx) => {
                  const isExpanded = expandedCategory === c.categoryId;
                  const categoryFiles = (uploadedDocuments || []).filter(
                    (doc) => doc.category.id === c.categoryId
                  );
                  return (
                    <div key={idx} className={styles.listItemWrapper}>
                      <div
                        className={styles.listItem}
                        onClick={() => setExpandedCategory(isExpanded ? null : c.categoryId)}
                        style={{ cursor: "pointer", border: "none", background: "none" }}
                      >
                        <div>
                          <p className={styles.listItemText}>{c.categoryName}</p>
                          <p className={styles.listItemSub}>{formatBytes(c.totalSize)} uploaded</p>
                        </div>
                        <span className={styles.listItemBadge}>{c.count} files</span>
                      </div>
                      {isExpanded && (
                        <div className={styles.nestedFileList}>
                          {categoryFiles.length === 0 ? (
                            <p className={styles.noData} style={{ padding: "var(--space-2) 0" }}>No files in this category.</p>
                          ) : (
                            categoryFiles.map((doc) => (
                              <div key={doc.id} className={styles.nestedFileItem} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
                                  <FileText size={14} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                                  {doc.fileUrl ? (
                                    <a
                                      href={doc.fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={styles.nestedFileLink}
                                      title="Open original document"
                                    >
                                      {doc.fileName}
                                    </a>
                                  ) : (
                                    <span style={{ fontSize: '0.85rem' }}>{doc.fileName}</span>
                                  )}
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                  <span className={styles.nestedFileSize}>{formatBytes(doc.fileSize)}</span>
                                  {doc.fileUrl && (
                                    <a
                                      href={doc.fileUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      title="Open in new tab"
                                      style={{ color: 'var(--color-primary)', display: 'inline-flex', alignItems: 'center' }}
                                    >
                                      <ExternalLink size={13} />
                                    </a>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Upload History / Timeline */}
        <div className={styles.card}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "var(--space-4)", flexWrap: "wrap", gap: "var(--space-2)" }}>
            <h3 className={styles.sectionTitle} style={{ marginBottom: 0 }}>
              <Clock size={18} />
              Uploaded Documents ({filteredDocs.length})
            </h3>
            <input
              type="text"
              placeholder="Search documents..."
              value={docSearch}
              onChange={(e) => setDocSearch(e.target.value)}
              className="form-input"
              style={{ fontSize: "var(--text-xs)", padding: "4px var(--space-3)", width: "180px", height: "32px" }}
            />
          </div>
          {filteredDocs.length === 0 ? (
            <p className={styles.noData}>No documents match search.</p>
          ) : (
            <div className={styles.timeline} style={{ maxHeight: "500px", overflowY: "auto", paddingRight: "var(--space-2)" }}>
              {filteredDocs.map((doc) => (
                <div key={doc.id} className={styles.timelineItem}>
                  <div className={styles.timelineLine}></div>
                  <div className={styles.timelineIcon}>
                    <FileText size={16} />
                  </div>
                  <div className={styles.timelineContent}>
                    <div className={styles.timelineMeta}>
                      <span className={styles.timelineFile} title={doc.fileName}>
                        {doc.fileUrl ? (
                          <a href={doc.fileUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--color-primary)", textDecoration: "none", fontWeight: 600 }}>
                            {doc.fileName.length > 25 ? doc.fileName.substring(0, 25) + "..." : doc.fileName}
                          </a>
                        ) : (
                          doc.fileName.length > 25 ? doc.fileName.substring(0, 25) + "..." : doc.fileName
                        )}
                      </span>
                      <span className={styles.timelineDate}>
                        {new Date(doc.createdAt).toLocaleDateString()} at{" "}
                        {new Date(doc.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '4px' }}>
                      <div className={styles.listItemSub}>Size: {formatBytes(doc.fileSize)}</div>
                      {doc.fileUrl && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.75rem',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: 'var(--color-primary-light, rgba(124, 58, 237, 0.1))',
                              color: 'var(--color-primary, #7c3aed)',
                              textDecoration: 'none',
                              fontWeight: 500
                            }}
                            title="Open original document in new tab"
                          >
                            <ExternalLink size={11} /> Open
                          </a>
                          <a
                            href={doc.fileUrl}
                            download={doc.fileName}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.75rem',
                              padding: '2px 8px',
                              borderRadius: '4px',
                              background: 'var(--color-border-subtle, #f3f4f6)',
                              color: 'var(--text-secondary, #4b5563)',
                              textDecoration: 'none',
                              fontWeight: 500
                            }}
                            title="Download original document"
                          >
                            <Download size={11} /> Download
                          </a>
                        </div>
                      )}
                    </div>
                    <div className={styles.timelineTags}>
                      <span className={styles.timelineTag}>{doc.category.name}</span>
                      {doc.folder && (
                        <span className={styles.timelineTag}>{doc.folder.name}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Full Width Bottom: Login History */}
      <div className={styles.card} style={{ marginTop: "var(--space-6)" }}>
        <h3 className={styles.sectionTitle}>
          <Clock size={18} />
          Recent Login History
        </h3>
        <Table
          columns={loginHistoryColumns}
          data={loginHistory || []}
          emptyMessage="No recent logins recorded."
        />
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Revoke Access & Detach Email"
        message={`Are you sure you want to revoke access for "${profile.name}" (${profile.email})? Their active sessions will be terminated and their email address detached. All profile history, files, and permissions will be retained.`}
        confirmLabel={isRevoking ? "Revoking..." : "Revoke Email Access"}
        variant="danger"
        icon="revokeEmail"
        onConfirm={handleRevokeEmail}
        onCancel={() => setConfirmOpen(false)}
      />

      <AssignEmailModal
        isOpen={isAssignEmailOpen}
        onClose={() => setIsAssignEmailOpen(false)}
        user={{
          id: profile.id,
          name: profile.name,
          email: profile.email,
          companyId: profile.companyId,
          roleId: profile.role?.id || "",
          createdAt: profile.createdAt,
          isActive: profile.isActive,
        }}
        onSuccess={(updatedUser) => {
          setData((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              profile: {
                ...prev.profile,
                email: updatedUser.email,
                isActive: updatedUser.isActive !== undefined ? updatedUser.isActive : true,
              },
            };
          });
        }}
      />
    </div>
  );
}
