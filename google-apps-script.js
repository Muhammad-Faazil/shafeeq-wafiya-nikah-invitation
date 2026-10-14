/**
 * ============================================================================
 * TIMELESS GRACE - WEDDING RSVP GOOGLE APPS SCRIPT WEB APP
 * ============================================================================
 * 
 * This script receives RSVP form submissions from your wedding invitation website,
 * automatically saves guest responses into a Google Sheet, and optionally sends an
 * instant HTML email notification to the organizer/client.
 * 
 * ----------------------------------------------------------------------------
 * STEP-BY-STEP DEPLOYMENT INSTRUCTIONS:
 * ----------------------------------------------------------------------------
 * 1. Open Google Sheets (https://sheets.google.com) and create a new sheet
 *    (e.g., "Wedding RSVPs - Danish Khan & Shabana Banu").
 * 2. In the top menu, go to: Extensions > Apps Script.
 * 3. Delete any code currently in the editor (Code.gs) and paste this entire file.
 * 4. Update the CONFIG section below (notification email, wedding title, etc.).
 * 5. Click "Save" (disk icon) or press Ctrl+S.
 * 6. In the top right, click "Deploy" > "New deployment".
 * 7. Click the gear icon next to "Select type" and choose "Web app".
 * 8. Configure the deployment settings:
 *      - Description: "RSVP Form Endpoint"
 *      - Execute as: "Me (your account)"
 *      - Who has access: "Anyone"  <-- CRITICAL: Allows guests to RSVP without login!
 * 9. Click "Deploy".
 * 10. Click "Authorize access" and grant the required permissions with your Google account.
 * 11. Copy the "Web app URL" (it looks like: https://script.google.com/macros/s/.../exec).
 * 12. Paste that URL into your website's custom.js file in `RSVP_CONFIG.scriptUrl`.
 * ============================================================================
 */

// ============================================================================
// CUSTOMIZATION CONFIGURATION
// Customize these settings for each client / wedding
// ============================================================================
const CONFIG = {
  // GOOGLE SHEET ID:
  // - If you opened Apps Script directly from your Google Sheet (Extensions > Apps Script),
  //   leave this EMPTY ("")! It will automatically connect to your active sheet.
  // - If you created a standalone script at script.google.com, paste your Google Sheet ID:
  //   (The long string of letters and numbers in your Google Sheet URL between /d/ and /edit)
  SHEET_ID: "",

  // SHEET / TAB NAME:
  // The name of the tab in your spreadsheet where responses will be saved.
  // If this tab does not exist, the script will create it automatically!
  SHEET_NAME: "RSVP",

  // NOTIFICATION EMAIL:
  // The email address that should receive new RSVP notifications.
  // Replace with your email or your client's email.
  NOTIFICATION_EMAIL: "YOUR_EMAIL_HERE@gmail.com",

  // WEDDING / EVENT TITLE:
  // Displayed in email notifications and sheet headers.
  WEDDING_TITLE: "Danish Khan & Shabana Banu Wedding",

  // EMAIL NOTIFICATION TOGGLE:
  // Set to true to receive an email on every RSVP. Set to false to only log in Google Sheets.
  SEND_EMAIL_NOTIFICATION: true
};

// ============================================================================
// POST REQUEST HANDLER (Receives RSVP submissions)
// ============================================================================
function doPost(e) {
  // Use LockService to prevent race conditions when multiple guests submit at the same time
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000); // Wait up to 10 seconds for a lock
  } catch (lockError) {
    return createJsonResponse({
      result: "error",
      message: "Server is currently busy. Please try submitting again in a moment."
    });
  }

  try {
    // Parse incoming request data (supports JSON text/plain and URL-encoded forms)
    var data = parsePayload(e);

    var fullName = (data.fullName || data["Your Full Name"] || "").trim();
    var attendance = (data.attendance || data["Will you come?"] || "").trim();
    var guests = (data.guests || data["Number of guests attending"] || "0").trim();
    var timestamp = new Date();

    if (!fullName) {
      return createJsonResponse({
        result: "error",
        message: "Full name is required."
      });
    }

    if (!attendance) {
      return createJsonResponse({
        result: "error",
        message: "Attendance choice is required."
      });
    }

    // 1. Record response in Google Sheets
    var sheet = getTargetSheet();
    ensureHeaders(sheet);
    sheet.appendRow([
      timestamp,
      fullName,
      attendance,
      guests
    ]);

    // 2. Send email notification (if configured and enabled)
    var emailSent = false;
    if (CONFIG.SEND_EMAIL_NOTIFICATION &&
        CONFIG.NOTIFICATION_EMAIL &&
        CONFIG.NOTIFICATION_EMAIL !== "YOUR_EMAIL_HERE@gmail.com") {
      try {
        sendNotificationEmail(fullName, attendance, guests, timestamp);
        emailSent = true;
      } catch (mailErr) {
        Logger.log("Email notification failed: " + mailErr.toString());
      }
    }

    return createJsonResponse({
      result: "success",
      message: "RSVP successfully recorded.",
      emailSent: emailSent
    });

  } catch (err) {
    Logger.log("Error in doPost: " + err.toString());
    return createJsonResponse({
      result: "error",
      message: "Internal server error: " + err.toString()
    });
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// GET REQUEST HANDLER (Health-check / verification)
// ============================================================================
function doGet(e) {
  return createJsonResponse({
    status: "active",
    weddingTitle: CONFIG.WEDDING_TITLE,
    sheetName: CONFIG.SHEET_NAME,
    emailConfigured: (CONFIG.NOTIFICATION_EMAIL !== "YOUR_EMAIL_HERE@gmail.com"),
    message: "RSVP Web App endpoint is active and ready to receive submissions."
  });
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Parses payload from either JSON text/plain or standard form data.
 */
function parsePayload(e) {
  var data = {};
  if (e && e.postData && e.postData.contents) {
    try {
      data = JSON.parse(e.postData.contents);
    } catch (parseError) {
      data = e.parameter || {};
    }
  } else if (e && e.parameter) {
    data = e.parameter;
  }
  return data;
}

/**
 * Retrieves the target Google Sheet tab based on CONFIG.
 */
function getTargetSheet() {
  var ss;
  if (CONFIG.SHEET_ID && CONFIG.SHEET_ID.trim() !== "") {
    ss = SpreadsheetApp.openById(CONFIG.SHEET_ID.trim());
  } else {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }

  if (!ss) {
    throw new Error("Could not access spreadsheet. Please provide a valid SHEET_ID or bind this script directly to a Google Sheet via Extensions > Apps Script.");
  }

  var sheetName = CONFIG.SHEET_NAME || "RSVP";
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  return sheet;
}

/**
 * Automatically creates and styles header row if the sheet is empty.
 */
function ensureHeaders(sheet) {
  if (sheet.getLastRow() === 0) {
    var headers = [
      "Timestamp",
      "Guest Full Name",
      "Attendance Status",
      "Number of Guests"
    ];
    sheet.appendRow(headers);

    // Style the header row with wedding gold colors
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange.setFontWeight("bold");
    headerRange.setBackground("#cfab66");
    headerRange.setFontColor("#ffffff");
    headerRange.setFontFamily("Arial");
    headerRange.setFontSize(11);
    sheet.setFrozenRows(1);

    // Auto-adjust column widths
    sheet.setColumnWidth(1, 170); // Timestamp
    sheet.setColumnWidth(2, 220); // Name
    sheet.setColumnWidth(3, 160); // Attendance
    sheet.setColumnWidth(4, 140); // Guests
  }
}

/**
 * Sends a clean, elegant HTML notification email for each RSVP.
 */
function sendNotificationEmail(fullName, attendance, guests, timestamp) {
  var isAttending = attendance.toLowerCase().indexOf("yes") !== -1;
  var statusBadgeColor = isAttending ? "#2e7d32" : "#c62828";
  var statusBg = isAttending ? "#e8f5e9" : "#ffebee";
  var statusText = isAttending ? "Attending" : "Declined";

  var formattedTime = Utilities.formatDate(
    timestamp,
    Session.getScriptTimeZone() || "GMT",
    "EEEE, MMMM dd, yyyy 'at' hh:mm a"
  );

  var subject = "RSVP Notification: " + fullName + " (" + statusText + ") - " + CONFIG.WEDDING_TITLE;

  var htmlBody = 
    '<div style="font-family: Arial, sans-serif; max-width: 580px; margin: 0 auto; background-color: #fdfcf9; border: 1px solid #e8dec8; border-radius: 8px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">' +
      '<div style="background-color: #cfab66; padding: 26px 20px; text-align: center; color: #ffffff;">' +
        '<h1 style="margin: 0; font-size: 24px; font-weight: normal; letter-spacing: 1px;">' + CONFIG.WEDDING_TITLE + '</h1>' +
        '<p style="margin: 6px 0 0 0; font-size: 14px; opacity: 0.95;">New RSVP Submission Received</p>' +
      '</div>' +
      '<div style="padding: 24px 30px; color: #333333;">' +
        '<table style="width: 100%; border-collapse: collapse; margin-top: 5px;">' +
          '<tr>' +
            '<td style="padding: 12px 0; border-bottom: 1px solid #f0e6d6; font-size: 14px; color: #777; width: 42%;">Guest Name:</td>' +
            '<td style="padding: 12px 0; border-bottom: 1px solid #f0e6d6; font-size: 16px; font-weight: bold; color: #222;">' + fullName + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td style="padding: 12px 0; border-bottom: 1px solid #f0e6d6; font-size: 14px; color: #777;">Attendance:</td>' +
            '<td style="padding: 12px 0; border-bottom: 1px solid #f0e6d6;">' +
              '<span style="display: inline-block; padding: 5px 14px; border-radius: 14px; font-size: 13px; font-weight: 600; color: ' + statusBadgeColor + '; background-color: ' + statusBg + ';">' +
                attendance +
              '</span>' +
            '</td>' +
          '</tr>' +
          '<tr>' +
            '<td style="padding: 12px 0; border-bottom: 1px solid #f0e6d6; font-size: 14px; color: #777;">Number of Guests:</td>' +
            '<td style="padding: 12px 0; border-bottom: 1px solid #f0e6d6; font-size: 15px; color: #222; font-weight: 600;">' + guests + '</td>' +
          '</tr>' +
          '<tr>' +
            '<td style="padding: 12px 0; font-size: 14px; color: #777;">Submitted At:</td>' +
            '<td style="padding: 12px 0; font-size: 14px; color: #555;">' + formattedTime + '</td>' +
          '</tr>' +
        '</table>' +
      '</div>' +
      '<div style="background-color: #f7f3ea; padding: 14px 20px; text-align: center; font-size: 12px; color: #8c826c; border-top: 1px solid #ede4d1;">' +
        'This response has been automatically recorded in your RSVP Google Sheet.' +
      '</div>' +
    '</div>';

  var plainBody = 
    "New RSVP for " + CONFIG.WEDDING_TITLE + "\n\n" +
    "Guest Name: " + fullName + "\n" +
    "Attendance: " + attendance + "\n" +
    "Number of Guests: " + guests + "\n" +
    "Date: " + formattedTime + "\n\n" +
    "Logged in your Google Sheet.";

  MailApp.sendEmail({
    to: CONFIG.NOTIFICATION_EMAIL,
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody
  });
}

/**
 * Returns a standardized JSON response output.
 */
function createJsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
