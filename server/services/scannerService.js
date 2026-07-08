const File = require('../models/File');
const Scan = require('../models/Scan');
const Threat = require('../models/Threat');
const ApiError = require('../utils/ApiError');
const path = require('path');
const socketManager = require('../socket/socketManager');

class ScannerService {
  /**
   * Helper to simulate heuristic threat analysis based on file type.
   * In a real production system, this would call an external AI/AV engine.
   */
  _simulateAnalysis(mimeType, filename) {
    const ext = path.extname(filename).toLowerCase();
    
    // High Risk: Executables and shell scripts, or simulated infected names
    if (
      ['.exe', '.bat', '.sh', '.cmd', '.msi'].includes(ext) ||
      mimeType.includes('executable') ||
      filename.toLowerCase().includes('infected')
    ) {
      return {
        score: Math.floor(Math.random() * 20) + 80, // 80-100
        level: 'Critical',
        signatureMatch: 'W32.PossibleMalware.Heur',
        heuristicResult: 'Suspicious executable payload detected.',
        aiAnalysis: 'AI flagged binary as potentially malicious due to obfuscated code sections.',
      };
    }
    
    // Medium Risk: Macros and scripts
    if (['.js', '.py', '.php', '.vbs', '.docm', '.xlsm'].includes(ext)) {
      return {
        score: Math.floor(Math.random() * 30) + 40, // 40-70
        level: 'Medium',
        signatureMatch: 'None',
        heuristicResult: 'Script/Macro file detected. Manual review recommended.',
        aiAnalysis: 'AI detected embedded scripting capabilities. Execution risk is moderate.',
      };
    }

    // Low Risk: Standard documents, images, and media
    return {
      score: Math.floor(Math.random() * 20), // 0-20
      level: 'Low',
      signatureMatch: 'None',
      heuristicResult: 'Clean',
      aiAnalysis: 'No abnormal patterns detected. File structure appears normal.',
    };
  }

  /**
   * Analyzes a file, checking for duplicates and calculating threat metrics.
   */
  async analyzeFile(fileId, ownerId) {
    const file = await File.findOne({ _id: fileId, owner: ownerId });
    if (!file) {
      throw new ApiError(404, 'File not found for analysis.');
    }

    // Check for duplicates globally using cryptographic hash
    const duplicateCount = await File.countDocuments({ fileHash: file.fileHash }) - 1;
    const finalDuplicateCount = Math.max(0, duplicateCount); // Ensure no negative values

    // Run simulated analysis
    const analysis = this._simulateAnalysis(file.mimeType, file.name);

    // Create Scan Record
    const scan = await Scan.create({
      fileId: file._id,
      ownerId: ownerId,
      fileHash: file.fileHash,
      threatScore: analysis.score,
      riskLevel: analysis.level,
      duplicatesFound: finalDuplicateCount,
      metadata: {
        size: file.size,
        mimeType: file.mimeType,
        extension: path.extname(file.name),
      },
    });

    // Create detailed Threat record if risk is not perfectly clean (score > 0)
    let threatDetails = null;
    if (analysis.score > 0) {
      threatDetails = await Threat.create({
        scanId: scan._id,
        fileId: file._id,
        signatureMatch: analysis.signatureMatch,
        heuristicResult: analysis.heuristicResult,
        aiAnalysis: analysis.aiAnalysis,
        severity: analysis.level,
      });
    }

    // Save scan analysis telemetry directly back to the File document
    file.threatScore = analysis.score;
    file.threatStatus =
      analysis.level === 'Critical'
        ? 'infected'
        : analysis.level === 'Medium'
        ? 'suspicious'
        : 'clean';

    if (analysis.level === 'Critical') {
      file.isTrashed = true;
      file.trashedAt = new Date();
    }
    await file.save();

    // Trigger real-time notifications
    try {
      const type = analysis.level === 'Critical' ? 'THREAT_FOUND' : analysis.level === 'Medium' ? 'SYSTEM_ALERT' : 'UPLOAD_SUCCESS';
      const title = analysis.level === 'Critical' ? '⚠️ Critical Threat Isolated' : analysis.level === 'Medium' ? '⚠️ Suspicious File Warning' : '🛡️ File Scan Complete';
      const message = analysis.level === 'Critical'
        ? `The file "${file.name}" was flagged as malware and quarantined.`
        : analysis.level === 'Medium'
        ? `The file "${file.name}" has scripting capabilities and requires manual review.`
        : `The file "${file.name}" has been scanned and verified clean.`;

      await socketManager.notifyUser(ownerId, title, message, type, '/dashboard');

      // If infected, also alert administrators
      if (analysis.level === 'Critical') {
        await socketManager.notifyAdmins(
          '🚨 Security Alarm: Threat Isolated',
          `User ${ownerId} uploaded infected file "${file.name}". Threat score: ${analysis.score}%`,
          'ADMIN_ALERT',
          '/admin'
        );
      }
    } catch (notifErr) {
      console.error('ScannerService: Failed to dispatch real-time alerts:', notifErr.message);
    }

    return { scan, threatDetails };
  }

  /**
   * Retrieves the scan history for a user.
   */
  async getScanHistory(ownerId) {
    const scans = await Scan.find({ ownerId }).sort({ createdAt: -1 }).populate('fileId', 'name path');
    return scans;
  }

  /**
   * Retrieves detailed information about a specific scan, including threat vectors.
   */
  async getScanDetails(scanId, ownerId) {
    const scan = await Scan.findOne({ _id: scanId, ownerId }).populate('fileId', 'name size mimeType');
    if (!scan) {
      throw new ApiError(404, 'Scan record not found.');
    }

    const threats = await Threat.find({ scanId: scan._id });
    
    return { scan, threats };
  }
}

module.exports = new ScannerService();
