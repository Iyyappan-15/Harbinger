import React, { useState, useEffect, useMemo } from 'react';
import {
  ThemeProvider,
  createTheme,
  CssBaseline,
  Box,
  Drawer,
  AppBar,
  Toolbar,
  List,
  Typography,
  Divider,
  IconButton,
  Container,
  Grid,
  Paper,
  Card,
  CardContent,
  Button,
  Slider,
  FormGroup,
  FormControlLabel,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  Chip,
  Tabs,
  Tab,
  Alert,
  Tooltip as MuiTooltip
} from '@mui/material';
import DbIcon from '@mui/icons-material/Storage';
import PlayIcon from '@mui/icons-material/PlayArrow';
import RefreshIcon from '@mui/icons-material/Refresh';
import HistoryIcon from '@mui/icons-material/History';
import DashboardIcon from '@mui/icons-material/Dashboard';
import HelpIcon from '@mui/icons-material/Help';
import DownloadIcon from '@mui/icons-material/Download';
import DescriptionIcon from '@mui/icons-material/Description';
import PrintIcon from '@mui/icons-material/Print';
import CodeIcon from '@mui/icons-material/Code';
import WarningIcon from '@mui/icons-material/Warning';
import MenuIcon from '@mui/icons-material/Menu';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import CheckIcon from '@mui/icons-material/Check';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import SpeedIcon from '@mui/icons-material/Speed';
import TuneIcon from '@mui/icons-material/Tune';
import SchoolIcon from '@mui/icons-material/School';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import Brightness4Icon from '@mui/icons-material/Brightness4';
import Brightness7Icon from '@mui/icons-material/Brightness7';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as ChartTooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceDot
} from 'recharts';

const API_URL = "http://localhost:8000";

// Helper to create Theme for Dark or Light mode
const getAppTheme = (mode) => createTheme({
  palette: {
    mode,
    primary: {
      main: mode === 'dark' ? '#4a9eff' : '#1976d2',
    },
    secondary: {
      main: '#9b59b6',
    },
    background: {
      default: mode === 'dark' ? '#0b0f19' : '#f8fafc',
      paper: mode === 'dark' ? '#111827' : '#ffffff',
    },
    error: {
      main: mode === 'dark' ? '#f87171' : '#dc2626',
    },
    warning: {
      main: mode === 'dark' ? '#fbbf24' : '#d97706',
    },
    success: {
      main: mode === 'dark' ? '#34d399' : '#16a34a',
    },
    text: {
      primary: mode === 'dark' ? '#f8fafc' : '#0f172a',
      secondary: mode === 'dark' ? '#94a3b8' : '#64748b',
    },
    divider: mode === 'dark' ? '#1f2937' : '#e2e8f0',
  },
  typography: {
    fontFamily: '"Inter", "system-ui", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "Helvetica", "Arial", sans-serif',
  },
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: mode === 'dark' ? '#111827' : '#ffffff',
          border: mode === 'dark' ? '1px solid #1f2937' : '1px solid #e2e8f0',
          borderRadius: 8,
          boxShadow: mode === 'dark' ? 'none' : '0 1px 3px 0 rgb(0 0 0 / 0.1)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: mode === 'dark' ? '#111827' : '#ffffff',
        },
      },
    },
  },
});

const drawerWidth = 320;

export default function App() {
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('harbinger_theme') || 'dark');
  const [activeTab, setActiveTab] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [dbStatus, setDbStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [currentSweep, setCurrentSweep] = useState(null);
  const [loading, setLoading] = useState(false);

  const toggleTheme = () => {
    const nextMode = themeMode === 'dark' ? 'light' : 'dark';
    setThemeMode(nextMode);
    localStorage.setItem('harbinger_theme', nextMode);
  };

  // Sweep parameters state
  const [threshold, setThreshold] = useState(2.0);
  const [runs, setRuns] = useState(5);
  const [selectedLevels, setSelectedLevels] = useState([5, 10, 15, 20, 25, 50]);
  const [copiedId, setCopiedId] = useState(null);

  const handleCopySql = (id, sqlText) => {
    navigator.clipboard.writeText(sqlText);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const allLevels = [5, 10, 15, 20, 25, 30, 40, 50, 75, 100];

  useEffect(() => {
    fetchDbStatus();
    fetchHistory();
  }, []);

  const fetchDbStatus = async () => {
    try {
      const res = await fetch(`${API_URL}/api/status`);
      const data = await res.json();
      setDbStatus(data);
    } catch (err) {
      console.error("Error fetching db status:", err);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await fetch(`${API_URL}/api/history`);
      const data = await res.json();
      setHistory(data);
      if (data.length > 0 && !currentSweep) {
        loadHistoryDetail(data[0].filename);
      }
    } catch (err) {
      console.error("Error fetching history:", err);
    }
  };

  const loadHistoryDetail = async (filename) => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/api/history/${filename}`);
      const data = await res.json();
      setCurrentSweep(data);
      if (data.results && data.results.length > 0) {
        // Sync parameters
        const sweepLevels = data.results.map(r => r.selectivity_pct);
        setSelectedLevels(sweepLevels);
      }
      setActiveTab(0); // Switch back to the dashboard tab to view the loaded report
    } catch (err) {
      console.error("Error loading history detail:", err);
    } finally {
      setLoading(false);
    }
  };

  const runSweep = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/run-sweep`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          threshold: threshold,
          levels: selectedLevels,
          runs: runs,
          save: true
        })
      });
      const data = await res.json();
      setCurrentSweep(data);
      fetchDbStatus();
      fetchHistory();
      setActiveTab(0); // Switch to dashboard view
    } catch (err) {
      alert("Sweep failed: " + err);
    } finally {
      setLoading(false);
    }
  };

  const handleLevelChange = (level) => {
    if (selectedLevels.includes(level)) {
      setSelectedLevels(selectedLevels.filter(l => l !== level));
    } else {
      setSelectedLevels([...selectedLevels, level].sort((a, b) => a - b));
    }
  };

  const exportData = (format) => {
    if (!currentSweep) return;
    const blob = new Blob(
      [JSON.stringify(currentSweep, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `harbinger_sweep_${Date.now()}.${format}`;
    link.click();
  };

  const getCleanPlanName = (planStr) => {
    if (!planStr) return "Unknown";
    if (planStr.includes("Index Only Scan")) return "Index-Only Scan";
    if (planStr.includes("Bitmap Heap Scan") || planStr.includes("Bitmap Index Scan")) return "Bitmap Scan";
    if (planStr.includes("Index Scan")) return "Index Scan";
    if (planStr.includes("Seq Scan") || planStr.includes("Sequential Scan")) return "Seq Scan";
    if (planStr.includes("Hash Join")) return "Hash Join";
    if (planStr.includes("Merge Join")) return "Merge Join";
    if (planStr.includes("Nested Loop")) return "Nested Loop";
    const firstLine = planStr.split('\n')[0].trim();
    return firstLine.split(' on ')[0];
  };

  const getPlanColor = (planName) => {
    if (planName === "Index-Only Scan") return "#10b981"; // Emerald green
    if (planName === "Index Scan") return "#4a9eff";      // Primary blue
    if (planName === "Bitmap Scan") return "#f59e0b";     // Amber
    if (planName === "Seq Scan") return "#9b59b6";        // Purple
    return "#38bdf8";
  };

  // Helper formatting values
  const getRiskColor = (risk) => {
    if (risk === "Critical Risk") return "error";
    if (risk === "High Risk") return "warning";
    if (risk === "Medium Risk") return "info";
    return "success";
  };

  const exportTextReport = () => {
    if (!currentSweep || !currentSweep.results) return;
    const dateStr = new Date().toLocaleString();
    const rows = currentSweep.results.map(r => {
      const planName = getCleanPlanName(r.plan_structure);
      const perf = r.is_perf_regression ? "Regressed" : "Safe";
      const plan = r.is_plan_transition ? "Changed" : "Stable";
      return `${String(r.selectivity_pct).padStart(4)}% | ${r.median_ms.toFixed(3).padStart(9)} ms | ${r.slowdown.toFixed(2).padStart(6)}x | ${planName.padEnd(12)} | ${perf.padEnd(9)} | ${plan}`;
    }).join('\n');

    let remsText = "";
    if (currentSweep.remediations && currentSweep.remediations.length > 0) {
      remsText = `
4. RULE-BASED REMEDIATION ADVISOR RECOMMENDATIONS
--------------------------------------------------------------------------------
` + currentSweep.remediations.map((r, i) => `
[${i + 1}] ${r.title.toUpperCase()} (${r.badge})
Rationale: ${r.rationale}
Expected Gain: ${r.expected_gain}
Recommended SQL:
${r.sql}
`).join('\n--------------------------------------------------------------------------------\n');
    }

    const reportContent = `================================================================================
                    HARBINGER QUERY FRAGILITY AUDIT REPORT
================================================================================
Generated: ${dateStr}
Target Table: ${currentSweep.target_table || "harbinger_lab.orders"}
Benchmark Query:
${currentSweep.benchmark_query || "Query unavailable"}

1. EXECUTIVE SUMMARY
--------------------------------------------------------------------------------
- Baseline Median Runtime            : ${currentSweep.baseline_median_ms ? currentSweep.baseline_median_ms.toFixed(3) : 0} ms
- Performance Fragility (FT_runtime) : ${currentSweep.ft_runtime !== null ? currentSweep.ft_runtime + "%" : "None"}
- Plan Transition Threshold (PTT)   : ${currentSweep.ptt !== null ? currentSweep.ptt + "%" : "None"}
- Risk Classification                : ${currentSweep.risk_classification}

2. DETAILED CHECKPOINT MEASUREMENTS
--------------------------------------------------------------------------------
 Sel | Median Time  | Slowdown | Plan Type    | Fragility | PTT Status
--------------------------------------------------------------------------------
${rows}
--------------------------------------------------------------------------------

3. ENGINE INTERPRETATION & FINDINGS
--------------------------------------------------------------------------------
First sampled runtime crossing: ${currentSweep.ft_runtime == null ? "Not observed" : currentSweep.ft_runtime + "%"}
First sampled plan change: ${currentSweep.ptt == null ? "Not observed" : currentSweep.ptt + "%"}
Slowdown threshold: ${currentSweep.threshold == null ? "Unknown" : currentSweep.threshold + "x"}
${remsText}
================================================================================
`;

    const blob = new Blob([reportContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Harbinger_Audit_Report_${Date.now()}.txt`;
    link.click();
  };

  const exportHtmlReport = () => {
    if (!currentSweep || !currentSweep.results) return;
    const dateStr = new Date().toLocaleString();
    const tableRows = currentSweep.results.map(r => {
      const planName = getCleanPlanName(r.plan_structure);
      const planColor = getPlanColor(planName);
      return `
      <tr style="border-bottom: 1px solid #ddd;">
        <td style="padding: 10px; font-weight: bold;">${r.selectivity_pct}%</td>
        <td style="padding: 10px;">${r.median_ms.toFixed(3)} ms</td>
        <td style="padding: 10px;">${r.slowdown.toFixed(2)}x</td>
        <td style="padding: 10px; font-family: monospace; font-weight: bold; color: ${planColor};">${planName}</td>
        <td style="padding: 10px;"><span style="background: ${r.is_perf_regression ? '#e74c3c' : '#2ecc71'}; color: white; padding: 3px 8px; border-radius: 4px; font-size: 12px;">${r.is_perf_regression ? 'Regressed' : 'Safe'}</span></td>
        <td style="padding: 10px;"><span style="background: ${r.is_plan_transition ? '#9b59b6' : '#95a5a6'}; color: white; padding: 3px 8px; border-radius: 4px; font-size: 12px;">${r.is_plan_transition ? 'Changed' : 'Stable'}</span></td>
      </tr>`;
    }).join('');

    const remediationsHtml = (currentSweep.remediations && currentSweep.remediations.length > 0) ? `
    <h3 style="margin-top: 32px; margin-bottom: 8px; color: #334155;">Automated Remediation & Index Advisor</h3>
    <p style="color: #64748b; font-size: 13px; margin-top: 0; margin-bottom: 16px;">Actionable database optimizations to prevent observed performance regressions.</p>
    ${currentSweep.remediations.map(r => `
      <div style="margin-top: 14px; padding: 18px; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; border-left: 5px solid ${r.badge_color || '#2563eb'};">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <h4 style="margin: 0; color: #0f172a; font-size: 15px;">${r.title}</h4>
          <span style="background: ${r.badge_color || '#2563eb'}; color: white; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: bold;">${r.badge}</span>
        </div>
        <p style="margin: 6px 0; color: #475569; font-size: 13px; line-height: 1.5;">${r.rationale}</p>
        <div style="margin: 8px 0; font-size: 12px; color: #059669; font-weight: 600;">⚡ Expected Gain: ${r.expected_gain}</div>
        <pre style="background: #0f172a; color: #f8fafc; padding: 12px; border-radius: 6px; font-size: 12px; overflow-x: auto; font-family: monospace; margin-top: 8px;">${r.sql}</pre>
      </div>
    `).join('')}
    ` : '';

    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <title>Harbinger Audit Report</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; margin: 40px; color: #1e293b; background: #f8fafc; }
    .container { max-width: 850px; margin: auto; background: white; padding: 36px; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
    h1 { color: #0f172a; margin-bottom: 4px; font-size: 28px; }
    .meta { color: #64748b; font-size: 13px; margin-bottom: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 12px; }
    .cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; margin-bottom: 28px; }
    .card { padding: 14px; border-radius: 8px; background: #f8fafc; border-left: 4px solid #3b82f6; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
    .card-title { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #64748b; font-weight: 600; }
    .card-val { font-size: 22px; font-weight: bold; margin-top: 6px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 14px; }
    th { background: #f1f5f9; padding: 10px 12px; text-align: left; border-bottom: 2px solid #cbd5e1; font-weight: 600; color: #334155; }
    .print-btn { background: #2563eb; color: white; border: none; padding: 10px 18px; border-radius: 6px; cursor: pointer; font-size: 14px; font-weight: 600; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(37,99,235,0.2); }
    .print-btn:hover { background: #1d4ed8; }
    @media print { .print-btn { display: none; } body { margin: 0; background: white; } .container { box-shadow: none; padding: 0; } }
  </style>
</head>
<body>
  <div class="container">
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
    <h1>HARBINGER</h1>
    <div class="meta">Automated Query Fragility Audit Report &bull; Generated: ${dateStr}</div>
    
    <div class="cards">
      <div class="card" style="border-left-color: ${currentSweep.ft_runtime ? '#ef4444' : '#94a3b8'};">
        <div class="card-title">Performance Fragility</div>
        <div class="card-val">${currentSweep.ft_runtime !== null ? currentSweep.ft_runtime + '%' : 'None'}</div>
      </div>
      <div class="card" style="border-left-color: ${currentSweep.ptt ? '#8b5cf6' : '#94a3b8'};">
        <div class="card-title">Plan Transition (PTT)</div>
        <div class="card-val">${currentSweep.ptt !== null ? currentSweep.ptt + '%' : 'None'}</div>
      </div>
      <div class="card" style="border-left-color: #10b981;">
        <div class="card-title">Baseline Median</div>
        <div class="card-val">${currentSweep.baseline_median_ms ? currentSweep.baseline_median_ms.toFixed(3) : 0} ms</div>
      </div>
      <div class="card" style="border-left-color: ${currentSweep.risk_classification && currentSweep.risk_classification.includes('Critical') ? '#ef4444' : '#f59e0b'};">
        <div class="card-title">Risk Level</div>
        <div class="card-val" style="font-size: 18px; margin-top: 8px;">${currentSweep.risk_classification}</div>
      </div>
    </div>

    <h3 style="margin-bottom: 8px; color: #334155;">Benchmark Query</h3>
    <pre style="background: #f1f5f9; padding: 14px; border-radius: 8px; font-size: 13px; color: #0f172a; overflow-x: auto; border: 1px solid #e2e8f0;">${currentSweep.benchmark_query || "Query unavailable"}</pre>

    <h3 style="margin-top: 24px; margin-bottom: 8px; color: #334155;">Checkpoint Measurements</h3>
    <table>
      <thead>
        <tr>
          <th>Selectivity</th>
          <th>Median Runtime</th>
          <th>Slowdown</th>
          <th>Query Plan</th>
          <th>Performance</th>
          <th>Plan Status</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>

    <div style="margin-top: 28px; padding: 16px; background: #eff6ff; border-radius: 8px; border-left: 4px solid #2563eb; color: #1e3a8a;">
      <strong>Key Research Finding:</strong><br>
      ${currentSweep.ft_runtime !== null && currentSweep.ptt === null
        ? 'Performance degraded at <strong>' + currentSweep.ft_runtime + '%</strong> selectivity without any execution plan transition. The query planner maintained an Index Scan despite a significant latency slowdown.'
        : currentSweep.ft_runtime !== null && currentSweep.ptt !== null
        ? 'Performance degradation occurred at <strong>' + currentSweep.ft_runtime + '%</strong> selectivity, while the execution plan transition occurred at <strong>' + currentSweep.ptt + '%</strong>.'
        : 'All evaluated checkpoints demonstrated stable execution performance.'
      }
    </div>

    ${remediationsHtml}
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, '_blank');
    if (!w) {
      const link = document.createElement('a');
      link.href = url;
      link.download = `Harbinger_Report_${Date.now()}.html`;
      link.click();
    }
  };

  const formatChartData = () => {
    if (!currentSweep || !currentSweep.results) return [];
    return currentSweep.results.map(r => ({
      name: `${r.selectivity_pct}%`,
      selectivity: r.selectivity_pct,
      runtime: parseFloat(r.median_ms.toFixed(3)),
      slowdown: parseFloat(r.slowdown.toFixed(2)),
      isRegressed: r.is_perf_regression,
      isTransitioned: r.is_plan_transition,
    }));
  };

  const chartData = formatChartData();
  const baselineMedian = currentSweep?.baseline_median_ms || 0;
  const thresholdLimit = currentSweep?.threshold == null ? null : baselineMedian * currentSweep.threshold;

  const currentTheme = useMemo(() => getAppTheme(themeMode), [themeMode]);

  return (
    <ThemeProvider theme={currentTheme}>
      <CssBaseline />
      <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default', color: 'text.primary' }}>
        
        {/* App Bar */}
        <AppBar
          position="fixed"
          sx={{
            zIndex: (theme) => theme.zIndex.drawer + 1,
            bgcolor: 'background.paper',
            color: 'text.primary',
            borderBottom: 1,
            borderColor: 'divider',
          }}
          elevation={themeMode === 'dark' ? 0 : 1}
        >
          <Toolbar>
            <IconButton
              color="inherit"
              aria-label="open drawer"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              edge="start"
              sx={{ mr: 2 }}
            >
              <MenuIcon />
            </IconButton>
            <Typography variant="h6" noWrap component="div" sx={{ flexGrow: 1, fontWeight: 'bold', letterSpacing: 0.5 }}>
              HARBINGER <span style={{ fontSize: 13, color: themeMode === 'dark' ? '#94a3b8' : '#64748b', fontWeight: 'normal' }}>| Query Fragility Analysis Engine</span>
            </Typography>

            {/* Dark/Light Theme Toggle */}
            <MuiTooltip title={themeMode === 'dark' ? "Switch to Light Mode" : "Switch to Dark Mode"}>
              <IconButton onClick={toggleTheme} color="inherit" sx={{ mr: 2 }} size="small">
                {themeMode === 'dark' ? <Brightness7Icon sx={{ color: '#fbbf24' }} /> : <Brightness4Icon sx={{ color: '#64748b' }} />}
              </IconButton>
            </MuiTooltip>
            
            {/* Live Database status Badge */}
            {dbStatus ? (
              <Chip
                icon={<DbIcon />}
                label={dbStatus.database_connected ? `DB Active (Selectivity: ${dbStatus.selectivity_pct}%)` : "DB Offline"}
                color={dbStatus.database_connected ? "success" : "error"}
                variant="outlined"
                sx={{ mr: 2 }}
              />
            ) : (
              <Chip icon={<DbIcon />} label="Connecting DB..." color="warning" variant="outlined" sx={{ mr: 2 }} />
            )}
            <IconButton onClick={fetchDbStatus} color="inherit" size="small">
              <RefreshIcon />
            </IconButton>
          </Toolbar>
        </AppBar>

        {/* Sidebar Settings Panel */}
        <Drawer
          variant="permanent"
          sx={{
            width: sidebarOpen ? drawerWidth : 0,
            flexShrink: 0,
            transition: 'width 0.2s ease-in-out',
            [`& .MuiDrawer-paper`]: {
              width: drawerWidth,
              boxSizing: 'border-box',
              bgcolor: themeMode === 'dark' ? '#0f1322' : '#f1f5f9',
              borderRight: 1,
              borderColor: 'divider',
              transform: sidebarOpen ? 'none' : `translateX(-${drawerWidth}px)`,
              transition: 'transform 0.2s ease-in-out',
            },
          }}
        >
          <Toolbar />
          <Box sx={{ p: 3 }}>
            <Typography variant="subtitle2" sx={{ color: '#888', mb: 2, letterSpacing: 1, textTransform: 'uppercase', fontSize: 11 }}>
              Configure Sweep Experiment
            </Typography>

            {/* Threshold Slider */}
            <Box sx={{ mb: 4 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2">Regression Threshold</Typography>
                <Typography variant="body2" color="primary" sx={{ fontWeight: 'bold' }}>{threshold}x</Typography>
              </Box>
              <Slider
                value={threshold}
                onChange={(e, val) => setThreshold(val)}
                min={1.2}
                max={5.0}
                step={0.1}
                valueLabelDisplay="auto"
                disabled={loading}
              />
              <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '13px', mt: 0.5, display: 'block', lineHeight: 1.35 }}>
                Cross this limit (x baseline) to trigger Performance Fragility (FT_runtime).
              </Typography>
            </Box>

            {/* Runs slider */}
            <Box sx={{ mb: 4 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="body2">Warm-Cache Runs</Typography>
                <Typography variant="body2" color="primary" sx={{ fontWeight: 'bold' }}>{runs}</Typography>
              </Box>
              <Slider
                value={runs}
                onChange={(e, val) => setRuns(val)}
                min={3}
                max={10}
                step={1}
                valueLabelDisplay="auto"
                disabled={loading}
              />
              <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '13px', mt: 0.5, display: 'block', lineHeight: 1.35 }}>
                Number of executions evaluated to determine the median query runtime.
              </Typography>
            </Box>

            {/* Selectivity checklist */}
            <Box sx={{ mb: 4 }}>
              <Typography variant="body2" sx={{ mb: 1 }}>Selectivity Range (%)</Typography>
              <Paper variant="outlined" sx={{ p: 2, maxHeight: 180, overflowY: 'auto', bgcolor: themeMode === 'dark' ? '#0b0f19' : '#ffffff' }}>
                <FormGroup>
                  {allLevels.map((lvl) => (
                    <FormControlLabel
                      key={lvl}
                      control={
                        <Checkbox
                          checked={selectedLevels.includes(lvl)}
                          onChange={() => handleLevelChange(lvl)}
                          size="small"
                          disabled={loading}
                        />
                      }
                      label={`${lvl}% selectivity`}
                      slotProps={{ typography: { fontSize: 13 } }}
                    />
                  ))}
                </FormGroup>
              </Paper>
            </Box>

            {/* Run button */}
            <Button
              variant="contained"
              fullWidth
              size="large"
              startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <PlayIcon />}
              onClick={runSweep}
              disabled={loading || selectedLevels.length < 2}
              sx={{ py: 1.5, fontWeight: 'bold' }}
            >
              {loading ? "Sweeping Live DB..." : "Execute Sweep"}
            </Button>
          </Box>
        </Drawer>

        {/* Main Work Area */}
        <Box
          component="main"
          sx={{
            flexGrow: 1,
            p: 3,
            width: sidebarOpen ? `calc(100% - ${drawerWidth}px)` : '100%',
            transition: 'width 0.2s / transform 0.2s ease-in-out',
            overflowY: 'auto',
            height: '100vh',
            boxSizing: 'border-box',
          }}
        >
          <Toolbar />
          
          {/* Top Tabs */}
          <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
            <Tabs value={activeTab} onChange={(e, val) => setActiveTab(val)}>
              <Tab icon={<DashboardIcon />} iconPosition="start" label="Engine Dashboard" />
              <Tab icon={<HistoryIcon />} iconPosition="start" label="Historical Sweeps" />
              <Tab icon={<CodeIcon />} iconPosition="start" label="Benchmark Details" />
            </Tabs>
          </Box>

          {activeTab === 0 && (
            <Container maxWidth="xl" disableGutters>
              
              {/* Load Loader */}
              {loading && (
                <Alert severity="info" icon={<CircularProgress size={20} />} sx={{ mb: 3 }}>
                  Performing warm execution timings across {selectedLevels.length} selectivity checkpoints. Do not shut down PostgreSQL.
                </Alert>
              )}

              {currentSweep ? (
                <Box sx={{ opacity: loading ? 0.35 : 1, pointerEvents: loading ? 'none' : 'auto', transition: 'opacity 0.2s ease-in-out' }}>
                  {/* Summary Metric Cards */}
                  <Grid container spacing={3} sx={{ mb: 3 }}>
                    
                    {/* FT_runtime card */}
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Card sx={{ borderLeft: `5px solid ${currentSweep.ft_runtime ? '#f87171' : '#1f2937'}` }}>
                        <CardContent>
                          <Typography color="text.secondary" variant="caption" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                            Performance Fragility (FT_runtime)
                          </Typography>
                          <Typography variant="h4" sx={{ fontWeight: 'bold', mt: 1 }}>
                            {currentSweep.ft_runtime !== null ? `${currentSweep.ft_runtime}%` : "None"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {currentSweep.threshold == null ? "Historical threshold unknown" : `First sampled level at or above ${currentSweep.threshold}x slowdown`}
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>

                    {/* PTT card */}
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Card sx={{ borderLeft: `5px solid ${currentSweep.ptt ? '#9b59b6' : '#1f2937'}` }}>
                        <CardContent>
                          <Typography color="text.secondary" variant="caption" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                            Plan Transition (PTT)
                          </Typography>
                          <Typography variant="h4" sx={{ fontWeight: 'bold', mt: 1, color: '#9b59b6', fontSize: currentSweep.ptt !== null ? 20 : 28 }}>
                            {currentSweep.ptt !== null ? (
                              `${currentSweep.ptt}% (${getCleanPlanName(currentSweep.results.find(r => r.selectivity_pct === currentSweep.ptt)?.plan_structure)})`
                            ) : "None"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Selectivity where plan type changes
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>

                    {/* Risk Classification card */}
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Card sx={{ borderLeft: `5px solid ${getRiskColor(currentSweep.risk_classification) === 'error' ? '#f87171' : getRiskColor(currentSweep.risk_classification) === 'warning' ? '#f59e0b' : '#10b981'}` }}>
                        <CardContent>
                          <Typography color="text.secondary" variant="caption" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                            Risk Classification
                          </Typography>
                          <Box sx={{ mt: 1 }}>
                            <Chip
                              label={currentSweep.risk_classification}
                              color={getRiskColor(currentSweep.risk_classification)}
                              size="medium"
                              sx={{ fontWeight: 'bold' }}
                            />
                          </Box>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                            Based on FT_runtime selectivity range
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>

                    {/* Baseline runtime card */}
                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                      <Card sx={{ borderLeft: '5px solid #10b981' }}>
                        <CardContent>
                          <Typography color="text.secondary" variant="caption" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                            Baseline Median Runtime
                          </Typography>
                          <Typography variant="h4" sx={{ fontWeight: 'bold', mt: 1, color: '#10b981' }}>
                            {currentSweep.baseline_median_ms.toFixed(3)} ms
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Execution time at baseline (5% selectivity)
                          </Typography>
                        </CardContent>
                      </Card>
                    </Grid>

                  </Grid>

                  {/* Interpretation Alert Box */}
                  <Alert severity={
                    currentSweep.ft_runtime !== null && currentSweep.ptt !== null
                      ? currentSweep.ft_runtime < currentSweep.ptt ? "error" : "warning"
                      : currentSweep.ft_runtime !== null ? "error" : "success"
                  } sx={{
                    mb: 4,
                    bgcolor: themeMode === 'dark' ? '#0f1322' : 'background.paper',
                    border: 1,
                    borderColor: 'divider',
                  }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 'bold', mb: 0.5 }}>
                      ENGINE INTERPRETATION:
                    </Typography>
                    <Typography variant="body2">
                      {currentSweep.ft_runtime !== null && currentSweep.ptt !== null ? (
                        currentSweep.ft_runtime < currentSweep.ptt ? (
                          `🔴 Case A Detected: Performance degrades at ${currentSweep.ft_runtime}% selectivity before the plan actually switches at ${currentSweep.ptt}%. FT_runtime (${currentSweep.ft_runtime}%) < PTT (${currentSweep.ptt}%). Plan-only monitoring would miss the earlier slowdown.`
                        ) : currentSweep.ft_runtime > currentSweep.ptt ? (
                          `🟡 Case C Detected: The planner switches plan at ${currentSweep.ptt}%, but performance degradation is delayed until ${currentSweep.ft_runtime}% selectivity.`
                        ) : (
                          `🟠 Performance regression and plan transition were first observed together at ${currentSweep.ft_runtime}%.`
                        )
                      ) : currentSweep.ft_runtime !== null && currentSweep.ptt === null ? (
                        `🔴 Case B Detected: Performance degrades at ${currentSweep.ft_runtime}% selectivity without any query plan transition. FT_runtime = ${currentSweep.ft_runtime}% | PTT = None. More matching rows can also increase runtime.`
                      ) : currentSweep.ft_runtime === null && currentSweep.ptt !== null ? (
                        `🟢 Case C Detected: Query plan changed at ${currentSweep.ptt}% selectivity, but execution time stayed below the safety threshold limit.`
                      ) : (
                        `🟢 Case D Detected: No performance regression or plan transitions detected up to ${Math.max(...currentSweep.results.map(r => r.selectivity_pct))}% selectivity.`
                      )}
                    </Typography>
                  </Alert>

                  {/* Chart Section */}
                  <Paper variant="outlined" sx={{ p: 3, mb: 4, bgcolor: themeMode === 'dark' ? '#0b0f19' : 'background.paper' }}>
                    <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
                      Selectivity vs. Execution Median Runtime
                    </Typography>
                    <Box sx={{ width: '100%', height: 350 }}>
                      <ResponsiveContainer>
                        <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke={themeMode === 'dark' ? '#222' : '#e2e8f0'} />
                          <XAxis dataKey="name" stroke={themeMode === 'dark' ? '#666' : '#94a3b8'} />
                          <YAxis stroke={themeMode === 'dark' ? '#666' : '#94a3b8'} label={{ value: 'Median Runtime (ms)', angle: -90, position: 'insideLeft', fill: themeMode === 'dark' ? '#666' : '#64748b' }} />
                          <ChartTooltip contentStyle={{ backgroundColor: themeMode === 'dark' ? '#111' : '#fff', borderColor: themeMode === 'dark' ? '#333' : '#cbd5e1', color: themeMode === 'dark' ? '#fff' : '#0f172a' }} />
                          
                          {/* Dotted threshold line */}
                          {thresholdLimit != null && <ReferenceLine
                            y={thresholdLimit}
                            stroke="#f59e0b"
                            strokeDasharray="4 4"
                            label={{
                              value: `Threshold Limit (${(thresholdLimit).toFixed(2)} ms)`,
                              fill: '#f59e0b',
                              position: 'insideBottomRight'
                            }}
                          />}
                          
                          <Line type="monotone" dataKey="runtime" name="Median Runtime (ms)" stroke={themeMode === 'dark' ? '#4a9eff' : '#2563eb'} strokeWidth={2.5} activeDot={{ r: 8 }} />
                          
                          {/* Mark execution regression points visually */}
                          {chartData.map((d, index) => {
                            if (d.isTransitioned) {
                              return <ReferenceDot key={index} x={d.name} y={d.runtime} r={6} fill="#9b59b6" stroke="none" />;
                            }
                            if (d.isRegressed) {
                              return <ReferenceDot key={index} x={d.name} y={d.runtime} r={6} fill="#f87171" stroke="none" />;
                            }
                            return null;
                          })}
                        </LineChart>
                      </ResponsiveContainer>
                    </Box>
                  </Paper>

                  {/* Summary Table */}
                  <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
                    Checkpoint Measurements Table
                  </Typography>
                  <TableContainer component={Paper} variant="outlined" sx={{ mb: 4 }}>
                    <Table size="small">
                      <TableHead sx={{ bgcolor: themeMode === 'dark' ? '#0b0f19' : '#f1f5f9' }}>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 'bold' }}>Selectivity (%)</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>Median Runtime</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>Slowdown Ratio</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>Query Plan</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>FT_runtime Status</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>PTT Status</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>Action Plan</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {currentSweep.results.map((row) => (
                          <TableRow
                            key={row.selectivity_pct}
                            sx={{
                              bgcolor: row.is_plan_transition
                                ? 'rgba(155, 89, 182, 0.15)'
                                : row.is_perf_regression
                                ? 'rgba(248, 113, 113, 0.1)'
                                : 'inherit'
                            }}
                          >
                            <TableCell sx={{ fontWeight: 'bold' }}>{row.selectivity_pct}%</TableCell>
                            <TableCell>{row.median_ms.toFixed(3)} ms</TableCell>
                            <TableCell>{row.slowdown.toFixed(2)}x</TableCell>
                            <TableCell sx={{ fontFamily: 'monospace', fontWeight: 'bold', color: getPlanColor(getCleanPlanName(row.plan_structure)) }}>
                              {getCleanPlanName(row.plan_structure)}
                            </TableCell>
                            <TableCell>
                              {row.is_perf_regression ? (
                                <Chip size="small" label="Regressed" color="error" variant="outlined" />
                              ) : (
                                <Chip size="small" label="Safe" color="success" variant="outlined" />
                              )}
                            </TableCell>
                            <TableCell>
                              {row.is_plan_transition ? (
                                <Chip size="small" label="Changed" color="secondary" />
                              ) : (
                                <Chip size="small" label="Stable" variant="outlined" />
                              )}
                            </TableCell>
                            <TableCell sx={{ fontStyle: 'italic', color: '#aaa', fontSize: 12 }}>
                              {(() => {
                                const plan = getCleanPlanName(row.plan_structure);
                                if (plan === "Seq Scan") return "Full table read: apply Partial Index or Partitioning";
                                if (plan === "Bitmap Scan") return "Hybrid scan active: moderate data drift range";
                                if (plan === "Index-Only Scan") return "Optimal: covering index eliminates heap access";
                                if (row.is_plan_transition) return "Plan transitioned: optimizer switched strategy";
                                if (row.is_perf_regression) return "Index scan bloat: performance degrading under drift";
                                return "No action required";
                              })()}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  {/* Rule-Based Remediation Advisor Section */}
                  {currentSweep.remediations && currentSweep.remediations.length > 0 && (
                    <Box sx={{ mt: 4, mb: 4 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                        <AutoFixHighIcon sx={{ color: themeMode === 'dark' ? '#4a9eff' : '#1976d2', fontSize: 26 }} />
                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: 'text.primary' }}>
                          Rule-Based Remediation Advisor
                        </Typography>
                        <Chip size="small" label={`${currentSweep.remediations.length} Strategies Available`} color="primary" variant="outlined" sx={{ ml: 1 }} />
                      </Box>
                      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
                        {(() => {
                          const scans = [...new Set(currentSweep.results.map(r => getCleanPlanName(r.plan_structure)))].join(', ');
                          const ft = currentSweep.ft_runtime ? `${currentSweep.ft_runtime}%` : null;
                          const ptt = currentSweep.ptt ? `${currentSweep.ptt}%` : null;
                          const parts = [];
                          if (ft) parts.push(`Performance regression at ${ft}`);
                          if (ptt) parts.push(`plan transition at ${ptt}`);
                          const summary = parts.length ? parts.join(', ') : 'stable query — no regression detected';
                          return `Scans observed: ${scans}. ${summary}. Recommendations are tailored to this specific sweep.`;
                        })()}
                      </Typography>

                      <Grid container spacing={2.5}>
                        {currentSweep.remediations.map((rem) => (
                          <Grid size={{ xs: 12, md: 6 }} key={rem.id}>
                            <Card
                              sx={{
                                height: '100%',
                                display: 'flex',
                                flexDirection: 'column',
                                bgcolor: themeMode === 'dark' ? '#0f172a' : '#ffffff',
                                border: 1,
                                borderColor: themeMode === 'dark' ? '#1e293b' : '#e2e8f0',
                                borderLeft: `4px solid ${rem.badge_color || '#3b82f6'}`,
                                transition: 'transform 0.15s ease-in-out, border-color 0.15s ease-in-out',
                                '&:hover': {
                                  borderColor: themeMode === 'dark' ? '#38bdf8' : '#2563eb',
                                  transform: 'translateY(-2px)'
                                }
                              }}
                            >
                              <CardContent sx={{ flexGrow: 1, p: 2.5 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                                  <Typography variant="subtitle1" sx={{ fontWeight: 'bold', color: 'text.primary', fontSize: 16 }}>
                                    {rem.title}
                                  </Typography>
                                  <Chip
                                    size="small"
                                    label={rem.badge}
                                    sx={{
                                      bgcolor: themeMode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.04)',
                                      color: rem.badge_color || '#38bdf8',
                                      borderColor: rem.badge_color || '#38bdf8',
                                      border: '1px solid',
                                      fontWeight: 'bold',
                                      fontSize: 11
                                    }}
                                  />
                                </Box>

                                {/* Student Analogy & Simple Explanation Banner */}
                                {rem.student_analogy && (
                                  <Box sx={{
                                    p: 1.5,
                                    mb: 1.5,
                                    borderRadius: 1.5,
                                    bgcolor: themeMode === 'dark' ? 'rgba(56, 189, 248, 0.08)' : '#f0f9ff',
                                    border: '1px solid',
                                    borderColor: themeMode === 'dark' ? 'rgba(56, 189, 248, 0.25)' : '#bae6fd',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 0.8
                                  }}>
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                      <SchoolIcon sx={{ color: themeMode === 'dark' ? '#38bdf8' : '#0284c7', fontSize: 18 }} />
                                      <Typography variant="caption" sx={{ color: themeMode === 'dark' ? '#38bdf8' : '#0284c7', fontWeight: 'bold', letterSpacing: 0.5, textTransform: 'uppercase' }}>
                                        Simple Analogy
                                      </Typography>
                                    </Box>
                                    <Typography variant="body2" sx={{ color: themeMode === 'dark' ? '#e0f2fe' : '#0369a1', fontSize: 12.5, fontWeight: 500, lineHeight: 1.4 }}>
                                      {rem.student_analogy}
                                    </Typography>
                                  </Box>
                                )}

                                {rem.simple_explanation ? (
                                  <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5, fontSize: 13, lineHeight: 1.55 }}>
                                    {rem.simple_explanation}
                                  </Typography>
                                ) : (
                                  <Typography variant="body2" sx={{ color: 'text.secondary', mb: 1.5, fontSize: 13, lineHeight: 1.5 }}>
                                    {rem.rationale}
                                  </Typography>
                                )}

                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, bgcolor: themeMode === 'dark' ? 'rgba(52, 211, 153, 0.1)' : 'rgba(22, 163, 74, 0.08)', borderRadius: 1, mb: 2, border: 1, borderColor: themeMode === 'dark' ? 'rgba(52, 211, 153, 0.2)' : 'rgba(22, 163, 74, 0.2)' }}>
                                  <SpeedIcon sx={{ color: themeMode === 'dark' ? '#34d399' : '#16a34a', fontSize: 18 }} />
                                  <Typography variant="caption" sx={{ color: themeMode === 'dark' ? '#34d399' : '#16a34a', fontWeight: 'bold' }}>
                                    Gain: {rem.expected_gain}
                                  </Typography>
                                </Box>

                                <Box sx={{ position: 'relative' }}>
                                  <pre
                                    style={{
                                      margin: 0,
                                      padding: '12px',
                                      paddingRight: '48px',
                                      backgroundColor: themeMode === 'dark' ? '#020617' : '#0f172a',
                                      border: themeMode === 'dark' ? '1px solid #1e293b' : '1px solid #334155',
                                      borderRadius: 6,
                                      overflowX: 'auto',
                                      fontFamily: '"JetBrains Mono", "Fira Code", monospace',
                                      fontSize: 12,
                                      color: '#93c5fd',
                                      lineHeight: 1.4
                                    }}
                                  >
                                    {rem.sql}
                                  </pre>
                                  <MuiTooltip title={copiedId === rem.id ? "Copied!" : "Copy SQL"}>
                                    <IconButton
                                      size="small"
                                      onClick={() => handleCopySql(rem.id, rem.sql)}
                                      sx={{
                                        position: 'absolute',
                                        top: 8,
                                        right: 8,
                                        bgcolor: copiedId === rem.id ? '#10b981' : 'rgba(255,255,255,0.1)',
                                        color: '#fff',
                                        '&:hover': {
                                          bgcolor: copiedId === rem.id ? '#059669' : 'rgba(255,255,255,0.2)'
                                        }
                                      }}
                                    >
                                      {copiedId === rem.id ? <CheckIcon sx={{ fontSize: 16 }} /> : <ContentCopyIcon sx={{ fontSize: 16 }} />}
                                    </IconButton>
                                  </MuiTooltip>
                                </Box>
                              </CardContent>
                            </Card>
                          </Grid>
                        ))}
                      </Grid>
                    </Box>
                  )}

                  {/* Actions/Download buttons */}
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 3 }}>
                    <Button variant="contained" color="primary" startIcon={<DescriptionIcon />} onClick={exportTextReport}>
                      Download Audit Report (.txt)
                    </Button>
                    <Button variant="outlined" color="secondary" startIcon={<PrintIcon />} onClick={exportHtmlReport}>
                      Print / Save as PDF
                    </Button>
                    <Button variant="outlined" startIcon={<DownloadIcon />} onClick={() => exportData('json')}>
                      Export JSON
                    </Button>
                  </Box>
                </Box>
              ) : (
                <Alert severity="warning">
                  No sweep execution results loaded. Configure the settings panel and click **Execute Sweep**.
                </Alert>
              )}
            </Container>
          )}

          {activeTab === 1 && (
            <Container maxWidth="xl" disableGutters>
              <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
                Historical Experiments Log
              </Typography>
              <TableContainer component={Paper} variant="outlined">
                <Table>
                  <TableHead sx={{ bgcolor: themeMode === 'dark' ? '#0b0f19' : '#f1f5f9' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 'bold' }}>Timestamp</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>Target Table</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>FT_runtime</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>PTT</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>Risk Level</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>Baseline (ms)</TableCell>
                      <TableCell sx={{ fontWeight: 'bold' }}>Action</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {history.length > 0 ? (
                      history.map((run) => (
                        <TableRow key={run.filename}>
                          <TableCell>{new Date(run.timestamp).toLocaleString()}</TableCell>
                          <TableCell>{run.target_table}</TableCell>
                          <TableCell sx={{ fontWeight: 'bold' }}>{run.ft_runtime !== null ? `${run.ft_runtime}%` : 'None'}</TableCell>
                          <TableCell sx={{ color: '#9b59b6', fontWeight: 'bold' }}>{run.ptt !== null ? `${run.ptt}%` : 'None'}</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={run.risk_classification}
                              color={getRiskColor(run.risk_classification)}
                              sx={{ fontWeight: 'bold' }}
                            />
                          </TableCell>
                          <TableCell>{run.baseline_median_ms.toFixed(3)} ms</TableCell>
                          <TableCell>
                            <Button size="small" variant="contained" onClick={() => loadHistoryDetail(run.filename)}>
                              Load Report
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={7} align="center" sx={{ py: 3 }}>
                          No past executions saved. Run a sweep to create one.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </Container>
          )}

          {activeTab === 2 && (
            <Container maxWidth="xl" disableGutters>
              <Typography variant="h6" sx={{ mb: 2, fontWeight: 'bold' }}>
                Target SQL Query and Schema Configuration
              </Typography>
              <Paper variant="outlined" sx={{ p: 3, bgcolor: themeMode === 'dark' ? '#0b0f19' : 'background.paper', mb: 3 }}>
                <Typography variant="subtitle2" color="primary" sx={{ mb: 1, fontWeight: 'bold' }}>
                  Target Table
                </Typography>
                <Typography variant="body2" sx={{ mb: 3, fontFamily: 'monospace' }}>
                  {dbStatus?.target_table || "harbinger_lab.orders"} ({dbStatus?.total_rows ?? "Unknown"} Total Rows)
                </Typography>

                <Typography variant="subtitle2" color="primary" sx={{ mb: 1, fontWeight: 'bold' }}>
                  Active SELECT Query
                </Typography>
                <pre style={{ margin: 0, padding: 16, backgroundColor: themeMode === 'dark' ? '#111827' : '#0f172a', border: '1px solid #1f2937', borderRadius: 4, overflowX: 'auto', fontFamily: '"JetBrains Mono", monospace', fontSize: 13, color: '#93c5fd' }}>
{dbStatus?.benchmark_query ?? "Query unavailable"}
                </pre>

                <Typography variant="subtitle2" color="primary" sx={{ mt: 3, mb: 1, fontWeight: 'bold' }}>
                  Active EXPLAIN Query
                </Typography>
                <pre style={{ margin: 0, padding: 16, backgroundColor: '#111827', border: '1px solid #1f2937', borderRadius: 4, overflowX: 'auto', fontFamily: '"JetBrains Mono", monospace', fontSize: 13 }}>
{dbStatus?.benchmark_query ? `EXPLAIN (ANALYZE, BUFFERS, TIMING OFF, FORMAT JSON)\n${dbStatus.benchmark_query}` : "Query unavailable"}
                </pre>
              </Paper>
            </Container>
          )}

        </Box>
      </Box>
    </ThemeProvider>
  );
}
