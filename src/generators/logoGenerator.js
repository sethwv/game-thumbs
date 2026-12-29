// ------------------------------------------------------------------------------
// logoGenerator.js
// This helper generates matchup logo images with team logos
// ------------------------------------------------------------------------------

const { createCanvas } = require('canvas');
const { drawLogoWithShadow, drawCenteredLogo, drawTeamNameCard, loadProcessedLogo, selectBestLogo, adjustColors, trimImage } = require('../helpers/imageUtils');
const { setShadow } = require('../helpers/shadows');
const logger = require('../helpers/logger');
const { DIAGONAL_SPLIT, LOGO } = require('../config/constants');

module.exports = {
    generateLogo,
    generateTeamNameLogo
};

// ------------------------------------------------------------------------------

async function generateLogo(teamA, teamB, options = {}) {
    const width = options.width || 800;
    const height = options.height || 800;
    const style = options.style || 1;
    const league = options.league;
    const useLight = options.useLight || false;
    const trim = options.trim !== undefined ? options.trim : true;
    const mode = options.mode;

    let logoBuffer;
    switch (style) {
        case 1:
            logoBuffer = await generateDiagonalSplit(teamA, teamB, width, height, league, useLight, mode);
            break;
        case 2:
            logoBuffer = await generateSideBySide(teamA, teamB, width, height, league, useLight, mode);
            break;
        case 3:
            logoBuffer = await generateCircleBadges(teamA, teamB, width, height, league, useLight, mode);
            break;
        case 4:
            logoBuffer = await generateSquareBadges(teamA, teamB, width, height, league, useLight, mode);
            break;
        case 5:
            logoBuffer = await generateCircleBadgesWithLeague(teamA, teamB, width, height, league, useLight, mode);
            break;
        case 6:
            logoBuffer = await generateSquareBadgesWithLeague(teamA, teamB, width, height, league, useLight, mode);
            break;
        case 7:
            logoBuffer = await generateFullSquare(teamA, teamB, width, height, league, useLight, mode);
            break;
        default:
            throw new Error(`Unknown logo style: ${style}. Valid styles are 1 through 7`);
    }

    // Apply trim if requested
    if (trim && style !== 7) {
        // Don't cache the final composed output trim
        logoBuffer = await trimImage(logoBuffer, false);
    }

    return logoBuffer;
}

// Square layout with a prominent league logo above the team logos.
async function generateFullSquare(teamA, teamB, width, height, league, useLight, mode) {
    if (!league || !(league.logoUrl || league.logoUrlAlt)) {
        throw new Error('League logo is required for style 7');
    }
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const { colorA, colorB } = adjustColors(teamA, teamB);

    ctx.fillStyle = '#20242b';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = colorA;
    ctx.beginPath();
    ctx.moveTo(0, height * 0.32);
    ctx.lineTo(width * 0.5, height * 0.55);
    ctx.lineTo(width * 0.5, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = colorB;
    ctx.beginPath();
    ctx.moveTo(width, height * 0.32);
    ctx.lineTo(width * 0.5, height * 0.55);
    ctx.lineTo(width * 0.5, height);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    const size = Math.min(width, height) * 0.34;
    const slots = [
        { team: teamA, color: colorA, x: width * 0.25 - size / 2, y: height * 0.70 - size / 2 },
        { team: teamB, color: colorB, x: width * 0.75 - size / 2, y: height * 0.70 - size / 2 }
    ];
    if (!teamA.skipLogos && !teamB.skipLogos) {
        for (const slot of slots) {
            if (mode === 'name') {
                drawTeamNameCard(ctx, { text: slot.team.fullName || slot.team.name, color: '#ffffff', x: slot.x, y: slot.y, boxSize: size });
            } else {
                const url = useLight ? slot.team.logo : await selectBestLogo(slot.team, slot.color);
                if (!url) throw new Error('Both teams must have logos');
                const image = await loadProcessedLogo(url);
                drawLogoWithShadow(ctx, image, slot.x, slot.y, size);
            }
        }
    }

    const image = await loadProcessedLogo(league.logoUrl || league.logoUrlAlt, { svgSupport: true });
    const logoSize = Math.min(width, height) * 0.30;
    const x = (width - logoSize) / 2;
    const y = height * 0.25 - logoSize / 2;
    drawCenteredLogo(ctx, image, x, y, logoSize, 'logoDropSoft');
    return canvas.toBuffer('image/png');
}

// ------------------------------------------------------------------------------
// mode:"name" single-team logo: a standalone transparent-background image with
// just the team's name text (white), used in place of downloading the real
// logo asset.
// ------------------------------------------------------------------------------

function generateTeamNameLogo(text, width = 800, height = 800) {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const boxSize = Math.min(width, height) * 0.9;
    drawTeamNameCard(ctx, { text, color: '#ffffff', x: (width - boxSize) / 2, y: (height - boxSize) / 2, boxSize });
    return canvas.toBuffer('image/png');
}

// ------------------------------------------------------------------------------
// Style 1: Diagonal Split (Thumbnail-style, compact)
// Thumbnail style 1 shrunk to logo style 6 footprint with transparent background
// ------------------------------------------------------------------------------

async function generateDiagonalSplit(teamA, teamB, width, height, league, useLight, mode) {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    
    const { colorA, colorB } = adjustColors(teamA, teamB);
    
    // Handle skipLogos flag for team resolution fallback
    if (teamA.skipLogos || teamB.skipLogos) {
        // Just draw the colored rectangle without team logos
        const centerX = width / 2;
        const centerY = height / 2;
        const availableWidth = width * LOGO.BADGE_ROW_WIDTH_SCALE;
        const badgeSize = availableWidth / 3;
        const thumbWidth = badgeSize * 3;
        const thumbHeight = badgeSize;
        const thumbX = centerX - (thumbWidth / 2);
        const thumbY = centerY - (thumbHeight / 2);
        
        // Draw shadow for entire rectangle first
        ctx.save();
        setShadow(ctx, 'logoDropStrong');
        ctx.fillStyle = 'rgba(0, 0, 0, 0)';
        ctx.fillRect(thumbX, thumbY, thumbWidth, thumbHeight);
        ctx.restore();
        
        // If colors are the same, just draw a single rectangle
        if (colorA === colorB) {
            ctx.fillStyle = colorA;
            ctx.fillRect(thumbX, thumbY, thumbWidth, thumbHeight);
        } else {
            // Diagonal split points
            const topDiagonalX = thumbX + (thumbWidth * DIAGONAL_SPLIT.LOGO.TOP);
            const bottomDiagonalX = thumbX + (thumbWidth * DIAGONAL_SPLIT.LOGO.BOTTOM);
            
            // Left side (teamA)
            ctx.fillStyle = colorA;
            ctx.beginPath();
            ctx.moveTo(thumbX, thumbY);
            ctx.lineTo(topDiagonalX, thumbY);
            ctx.lineTo(bottomDiagonalX, thumbY + thumbHeight);
            ctx.lineTo(thumbX, thumbY + thumbHeight);
            ctx.closePath();
            ctx.fill();
            
            // Right side (teamB)
            ctx.fillStyle = colorB;
            ctx.beginPath();
            ctx.moveTo(topDiagonalX, thumbY);
            ctx.lineTo(thumbX + thumbWidth, thumbY);
            ctx.lineTo(thumbX + thumbWidth, thumbY + thumbHeight);
            ctx.lineTo(bottomDiagonalX, thumbY + thumbHeight);
            ctx.closePath();
            ctx.fill();
        }
        
        // Draw league logo in center if provided
        if (league && league.logoUrl) {
            try {
                const leagueLogoUrl = league.logoUrl || league.logoUrlAlt;
                const leagueLogo = await loadProcessedLogo(leagueLogoUrl, { svgSupport: true });
                
                const leagueLogoSize = badgeSize * LOGO.DIAGONAL_CENTER_LEAGUE_SCALE;
                const leagueLogoX = centerX - (leagueLogoSize / 2);
                const leagueLogoY = centerY - (leagueLogoSize / 2);
                
                drawCenteredLogo(ctx, leagueLogo, leagueLogoX, leagueLogoY, leagueLogoSize, 'logoDropSoft');
            } catch (error) {
                logger.warn('Error loading league logo', { error: error.message });
            }
        }
        
        return canvas.toBuffer('image/png');
    }
    
    let logoA = null, logoB = null;
    if (mode !== 'name') {
        const teamALogoUrl = useLight ? teamA.logo : await selectBestLogo(teamA, colorA);
        const teamBLogoUrl = useLight ? teamB.logo : await selectBestLogo(teamB, colorB);

        if (!teamA.logo || !teamB.logo) {
            throw new Error('Both teams must have logos');
        }

        logoA = await loadProcessedLogo(teamALogoUrl);
        logoB = await loadProcessedLogo(teamBLogoUrl);
    }

    // Calculate thumbnail dimensions (same size as style 6 badge area)
    const centerX = width / 2;
    const centerY = height / 2;
    const availableWidth = width * LOGO.BADGE_ROW_WIDTH_SCALE;
    const badgeSize = availableWidth / 3;
    
    // Use the same dimensions as style 6: 3 badges wide, 1 badge tall
    const thumbWidth = badgeSize * 3;
    const thumbHeight = badgeSize;
    
    const thumbX = centerX - (thumbWidth / 2);
    const thumbY = centerY - (thumbHeight / 2);
    
    // Draw shadow for entire rectangle first
    ctx.save();
    setShadow(ctx, 'logoDropStrong');
    ctx.fillStyle = 'rgba(0, 0, 0, 0)'; // Transparent fill just for shadow
    ctx.fillRect(thumbX, thumbY, thumbWidth, thumbHeight);
    ctx.restore();
    
    // Diagonal split points (50% less horizontal than thumbnail style 1)
    const topDiagonalX = thumbX + (thumbWidth * DIAGONAL_SPLIT.LOGO.TOP);
    const bottomDiagonalX = thumbX + (thumbWidth * DIAGONAL_SPLIT.LOGO.BOTTOM);
    
    // Left side (teamA) - no shadow
    ctx.fillStyle = colorA;
    ctx.beginPath();
    ctx.moveTo(thumbX, thumbY);
    ctx.lineTo(topDiagonalX, thumbY);
    ctx.lineTo(bottomDiagonalX, thumbY + thumbHeight);
    ctx.lineTo(thumbX, thumbY + thumbHeight);
    ctx.closePath();
    ctx.fill();
    
    // Right side (teamB) - no shadow
    ctx.fillStyle = colorB;
    ctx.beginPath();
    ctx.moveTo(topDiagonalX, thumbY);
    ctx.lineTo(thumbX + thumbWidth, thumbY);
    ctx.lineTo(thumbX + thumbWidth, thumbY + thumbHeight);
    ctx.lineTo(bottomDiagonalX, thumbY + thumbHeight);
    ctx.closePath();
    ctx.fill();
    
    // Draw logos (same size as style 6)
    const logoMaxSize = badgeSize * LOGO.BADGE_LOGO_SCALE;

    // Team A slot (left side)
    const logoAX = thumbX + (thumbWidth * 0.2) - (logoMaxSize / 2);
    const logoAY = thumbY + (thumbHeight / 2) - (logoMaxSize / 2);

    // Team B slot (right side)
    const logoBX = thumbX + (thumbWidth * 0.8) - (logoMaxSize / 2);
    const logoBY = thumbY + (thumbHeight / 2) - (logoMaxSize / 2);

    if (mode === 'name') {
        drawTeamNameCard(ctx, { text: teamA.fullName || teamA.name, color: '#ffffff', x: logoAX, y: logoAY, boxSize: logoMaxSize });
        drawTeamNameCard(ctx, { text: teamB.fullName || teamB.name, color: '#ffffff', x: logoBX, y: logoBY, boxSize: logoMaxSize });
    } else {
        drawLogoWithShadow(ctx, logoA, logoAX, logoAY, logoMaxSize);
        drawLogoWithShadow(ctx, logoB, logoBX, logoBY, logoMaxSize);
    }
    
    // Draw league logo in center if provided
    if (league && league.logoUrl) {
        try {
            const leagueLogoUrl = league.logoUrl || league.logoUrlAlt;
            const leagueLogo = await loadProcessedLogo(leagueLogoUrl, { svgSupport: true });
            
            const leagueLogoSize = badgeSize * LOGO.DIAGONAL_CENTER_LEAGUE_SCALE;
            const leagueLogoX = centerX - (leagueLogoSize / 2);
            const leagueLogoY = centerY - (leagueLogoSize / 2);
            
            drawCenteredLogo(ctx, leagueLogo, leagueLogoX, leagueLogoY, leagueLogoSize, 'logoDropSoft');
        } catch (error) {
            logger.warn('Error loading league logo', { error: error.message });
        }
    }
    
    return canvas.toBuffer('image/png');
}

// ------------------------------------------------------------------------------
// Style 2: Side by Side
// ------------------------------------------------------------------------------

async function generateSideBySide(teamA, teamB, width, height, league, useLight, mode) {
    // Create canvas with transparent background
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    // Calculate logo size (50% of canvas for each logo)
    const logoSize = Math.min(width, height) * LOGO.SIDEBYSIDE_LOGO_SCALE;
    const spacing = width * 0.005; // 0.5% spacing between logos

    // Position logos side by side
    const logoAX = (width / 2) - logoSize - (spacing / 2);
    const logoAY = (height - logoSize) / 2;

    const logoBX = (width / 2) + (spacing / 2);
    const logoBY = (height - logoSize) / 2;

    if (mode === 'name') {
        drawTeamNameCard(ctx, { text: teamA.fullName || teamA.name, color: '#ffffff', x: logoAX, y: logoAY, boxSize: logoSize });
        drawTeamNameCard(ctx, { text: teamB.fullName || teamB.name, color: '#ffffff', x: logoBX, y: logoBY, boxSize: logoSize });
    } else {
        // Select which logo to use (logoAlt by default, unless useLight is true)
        const teamALogoUrl = useLight ? teamA.logo : (teamA.logoAlt || teamA.logo);
        const teamBLogoUrl = useLight ? teamB.logo : (teamB.logoAlt || teamB.logo);

        // Load both logos
        if (!teamA.logo || !teamB.logo) {
            throw new Error('Both teams must have logos');
        }

        const logoA = await loadProcessedLogo(teamALogoUrl);
        const logoB = await loadProcessedLogo(teamBLogoUrl);

        // Draw teamA logo (left) with aspect ratio maintained
        drawCenteredLogo(ctx, logoA, logoAX, logoAY, logoSize, 'panel');

        // Draw teamB logo (right) with aspect ratio maintained
        drawCenteredLogo(ctx, logoB, logoBX, logoBY, logoSize, 'panel');
    }
    
    // Draw league logo as a badge in the bottom center if league logo URL is provided
    if (league && league.logoUrl) {
        try {
            const leagueLogo = await loadProcessedLogo(league.logoUrl, { svgSupport: true });

            // League logo is smaller (15% of canvas size)
            const leagueLogoSize = Math.min(width, height) * LOGO.SIDEBYSIDE_LEAGUE_SCALE;
            const leagueLogoX = (width - leagueLogoSize) / 2;
            const leagueLogoY = height - leagueLogoSize - (height * 0.05);

            // Never add outline to league logo, always use shadow
            drawCenteredLogo(ctx, leagueLogo, leagueLogoX, leagueLogoY, leagueLogoSize, 'logoDropStrong');
        } catch (error) {
            logger.warn('Error loading league logo', { error: error.message });
        }
    }
    
    // Return PNG buffer with transparency
    return canvas.toBuffer('image/png');
}

// ------------------------------------------------------------------------------
// Style 3: Circle Badges
// ------------------------------------------------------------------------------

async function generateCircleBadges(teamA, teamB, width, height, league, useLight, mode) {
    // Create canvas with transparent background
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    // Use adjustColors to ensure colors are distinguishable
    const { colorA, colorB } = adjustColors(teamA, teamB);

    // Calculate sizes - circles positioned closer together to avoid overflow
    const badgeSize = Math.min(width, height) * LOGO.CIRCLE_BADGE_SCALE;
    const spacing = width * 0.05; // Reduced from 0.1 to bring circles closer
    const centerX = width / 2;
    const centerY = height / 2;

    // Position for teamA (left)
    const badgeAX = centerX - spacing - badgeSize;
    const badgeAY = centerY - (badgeSize / 2);

    // Position for teamB (right)
    const badgeBX = centerX + spacing;
    const badgeBY = centerY - (badgeSize / 2);

    let logoA = null, logoB = null;
    if (mode !== 'name') {
        // Select which logo to use based on background color contrast
        const teamALogoUrl = await selectBestLogo(teamA, colorA);
        const teamBLogoUrl = await selectBestLogo(teamB, colorB);

        // Load both logos
        if (!teamA.logo || !teamB.logo) {
            throw new Error('Both teams must have logos');
        }

        logoA = await loadProcessedLogo(teamALogoUrl);
        logoB = await loadProcessedLogo(teamBLogoUrl);
    }

    // Draw colored circle behind teamA logo with shadow
    ctx.save();
    setShadow(ctx, 'logoDropStrong');

    ctx.fillStyle = colorA;
    ctx.beginPath();
    ctx.arc(badgeAX + badgeSize / 2, badgeAY + badgeSize / 2, badgeSize * LOGO.CIRCLE_RADIUS_SCALE, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw teamA logo (80% to fit within circle) with aspect ratio maintained
    const logoSize = badgeSize * LOGO.BADGE_LOGO_SCALE;
    const logoContainerX = badgeAX + (badgeSize - logoSize) / 2;
    const logoContainerY = badgeAY + (badgeSize - logoSize) / 2;

    // Draw colored circle behind teamB logo with shadow
    ctx.save();
    setShadow(ctx, 'logoDropStrong');

    ctx.fillStyle = colorB;
    ctx.beginPath();
    ctx.arc(badgeBX + badgeSize / 2, badgeBY + badgeSize / 2, badgeSize * LOGO.CIRCLE_RADIUS_SCALE, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Draw teamB logo with aspect ratio maintained
    const logoContainerBX = badgeBX + (badgeSize - logoSize) / 2;
    const logoContainerBY = badgeBY + (badgeSize - logoSize) / 2;

    if (mode === 'name') {
        drawTeamNameCard(ctx, { text: teamA.fullName || teamA.name, color: '#ffffff', x: logoContainerX, y: logoContainerY, boxSize: logoSize });
        drawTeamNameCard(ctx, { text: teamB.fullName || teamB.name, color: '#ffffff', x: logoContainerBX, y: logoContainerBY, boxSize: logoSize });
    } else {
        drawCenteredLogo(ctx, logoA, logoContainerX, logoContainerY, logoSize);
        drawCenteredLogo(ctx, logoB, logoContainerBX, logoContainerBY, logoSize);
    }
    
    // Draw league logo at bottom center if league logo URL is provided
    if (league && league.logoUrl) {
        try {
            const leagueLogo = await loadProcessedLogo(league.logoUrl, { svgSupport: true });

            // League logo size (20% of canvas)
            const leagueLogoSize = Math.min(width, height) * LOGO.LEAGUE_LOGO_SCALE;
            const leagueLogoX = (width - leagueLogoSize) / 2;

            // Calculate bottom edge of circle badges
            const circleBottomY = badgeAY + badgeSize;
            // Position league logo to overlap the bottom line by 5% of its height
            const leagueLogoY = circleBottomY - (leagueLogoSize * 0.05);

            drawCenteredLogo(ctx, leagueLogo, leagueLogoX, leagueLogoY, leagueLogoSize, 'logoDropStrong');
        } catch (error) {
            logger.warn('Error loading league logo', { error: error.message });
        }
    }
    
    // Return PNG buffer with transparency
    return canvas.toBuffer('image/png');
}

// ------------------------------------------------------------------------------
// Style 4: Square Badges
// ------------------------------------------------------------------------------

async function generateSquareBadges(teamA, teamB, width, height, league, useLight, mode) {
    // Create canvas with transparent background
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    // Use adjustColors to ensure colors are distinguishable
    const { colorA, colorB } = adjustColors(teamA, teamB);

    let logoA = null, logoB = null;
    if (mode !== 'name') {
        // Select which logo to use based on adjusted team colors
        const teamALogoUrl = useLight ? teamA.logo : await selectBestLogo(teamA, colorA);
        const teamBLogoUrl = useLight ? teamB.logo : await selectBestLogo(teamB, colorB);

        // Load both logos
        if (!teamA.logo || !teamB.logo) {
            throw new Error('Both teams must have logos');
        }

        logoA = await loadProcessedLogo(teamALogoUrl);
        logoB = await loadProcessedLogo(teamBLogoUrl);
    }

    // Calculate sizes - two squares that join in the middle to form a rectangle
    const badgeSize = Math.min(width, height) * LOGO.SQUARE_BADGE_SCALE;
    const centerX = width / 2;
    const centerY = height / 2;
    
    // Position for teamA square (left half of rectangle)
    const badgeAX = centerX - badgeSize;
    const badgeAY = centerY - (badgeSize / 2);
    // Position for teamB square (right half of rectangle)
    const badgeBX = centerX;
    const badgeBY = centerY - (badgeSize / 2);

    // Draw a single rectangle with drop shadow underneath both squares
    ctx.save();
    setShadow(ctx, 'logoDropStrong');
    ctx.fillStyle = '#ffffff'; // dummy color, will be covered
    ctx.fillRect(badgeAX, badgeAY, badgeSize * 2, badgeSize);
    ctx.restore();

    // Draw left square (teamA) without shadow
    ctx.fillStyle = colorA;
    ctx.fillRect(badgeAX, badgeAY, badgeSize, badgeSize);

    // Draw right square (teamB) without shadow
    ctx.fillStyle = colorB;
    ctx.fillRect(badgeBX, badgeBY, badgeSize, badgeSize);

    // Draw teamA logo with aspect ratio maintained
    const logoSize = badgeSize * LOGO.BADGE_LOGO_SCALE;
    const logoContainerX = badgeAX + (badgeSize - logoSize) / 2;
    const logoContainerY = badgeAY + (badgeSize - logoSize) / 2;

    // Draw teamB logo with aspect ratio maintained
    const logoContainerBX = badgeBX + (badgeSize - logoSize) / 2;
    const logoContainerBY = badgeBY + (badgeSize - logoSize) / 2;

    if (mode === 'name') {
        drawTeamNameCard(ctx, { text: teamA.fullName || teamA.name, color: '#ffffff', x: logoContainerX, y: logoContainerY, boxSize: logoSize });
        drawTeamNameCard(ctx, { text: teamB.fullName || teamB.name, color: '#ffffff', x: logoContainerBX, y: logoContainerBY, boxSize: logoSize });
    } else {
        drawCenteredLogo(ctx, logoA, logoContainerX, logoContainerY, logoSize);
        drawCenteredLogo(ctx, logoB, logoContainerBX, logoContainerBY, logoSize);
    }

    // Draw league logo at bottom center if league logo URL is provided
    if (league && league.logoUrl) {
        try {
            const leagueLogo = await loadProcessedLogo(league.logoUrl, { svgSupport: true });

            // League logo size (20% of canvas)
            const leagueLogoSize = Math.min(width, height) * LOGO.LEAGUE_LOGO_SCALE;
            const leagueLogoX = (width - leagueLogoSize) / 2;

            // Calculate bottom edge of square badges
            const squareBottomY = badgeAY + badgeSize;
            // Position league logo to overlap the bottom line by 25% of its height
            const leagueLogoY = squareBottomY - (leagueLogoSize * 0.25);

            drawCenteredLogo(ctx, leagueLogo, leagueLogoX, leagueLogoY, leagueLogoSize, 'logoDropStrong');
        } catch (error) {
            logger.warn('Error loading league logo', { error: error.message });
        }
    }
    
    // Return PNG buffer with transparency
    return canvas.toBuffer('image/png');
}

// ------------------------------------------------------------------------------
// Style 5: Circle Badges with League (three circles)
// ------------------------------------------------------------------------------

async function generateCircleBadgesWithLeague(teamA, teamB, width, height, league, useLight, mode) {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    const { colorA, colorB } = adjustColors(teamA, teamB);

    if (!league || !league.logoUrl) {
        throw new Error('League logo is required for style 5');
    }

    let logoA = null, logoB = null;
    if (mode !== 'name') {
        const teamALogoUrl = useLight ? teamA.logo : await selectBestLogo(teamA, colorA);
        const teamBLogoUrl = useLight ? teamB.logo : await selectBestLogo(teamB, colorB);

        if (!teamA.logo || !teamB.logo) {
            throw new Error('Both teams must have logos');
        }

        logoA = await loadProcessedLogo(teamALogoUrl);
        logoB = await loadProcessedLogo(teamBLogoUrl);
    }

    // For white background, always prefer the default league logo
    // Only use alternate if default is not available
    const leagueLogoUrl = league.logoUrl || league.logoUrlAlt;
    if (!leagueLogoUrl) {
        throw new Error('League logo is required for style 5');
    }
    
    const leagueLogo = await loadProcessedLogo(leagueLogoUrl, { svgSupport: true });
    
    const centerX = width / 2;
    const centerY = height / 2;
    
    // Calculate badge size and circle radius
    // Start with 35% of canvas size for badge
    let badgeSize = Math.min(width, height) * LOGO.CIRCLE_BADGE_SCALE;
    const circleRadius = badgeSize * LOGO.CIRCLE_RADIUS_SCALE;
    
    // Calculate spacing to allow up to 5% overlap
    // With 5% overlap: spacing = badgeSize - (badgeSize * 0.05)
    const maxOverlap = badgeSize * 0.05;
    const spacing = badgeSize - maxOverlap;
    
    // Calculate total width of all three circles
    const totalWidth = spacing * 2 + badgeSize;
    
    // Check if circles would extend beyond canvas edges
    const halfTotalWidth = totalWidth / 2;
    const leftEdge = centerX - halfTotalWidth;
    const rightEdge = centerX + halfTotalWidth;
    const leftCircleExtent = leftEdge - circleRadius;
    const rightCircleExtent = rightEdge + circleRadius;
    
    // If circles extend beyond edges, scale down
    if (leftCircleExtent < 0 || rightCircleExtent > width) {
        const availableWidth = width;
        const neededWidth = totalWidth + (circleRadius * 2);
        const scaleFactor = availableWidth / neededWidth;
        badgeSize = badgeSize * scaleFactor;
    }
    
    // Recalculate with final badge size
    const finalCircleRadius = badgeSize * LOGO.CIRCLE_RADIUS_SCALE;
    const finalSpacing = badgeSize - (badgeSize * 0.05);
    const finalTotalWidth = finalSpacing * 2 + badgeSize;
    const startX = centerX - (finalTotalWidth / 2);
    
    // Always use white background for league logo
    const leagueBgColor = '#ffffff';
    
    const badges = [
        { logo: leagueLogo, bgColor: leagueBgColor, x: startX },
        { logo: logoA, bgColor: colorA, x: startX + finalSpacing, text: teamA.fullName || teamA.name },
        { logo: logoB, bgColor: colorB, x: startX + finalSpacing * 2, text: teamB.fullName || teamB.name }
    ];

    badges.forEach(badge => {
        const badgeX = badge.x;
        const badgeY = centerY - (badgeSize / 2);

        ctx.save();
        setShadow(ctx, 'logoDropStrong');

        ctx.fillStyle = badge.bgColor;
        ctx.beginPath();
        ctx.arc(badgeX + badgeSize / 2, badgeY + badgeSize / 2, finalCircleRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        const logoMaxSize = badgeSize * LOGO.BADGE_LOGO_SCALE;
        const logoContainerX = badgeX + (badgeSize - logoMaxSize) / 2;
        const logoContainerY = badgeY + (badgeSize - logoMaxSize) / 2;

        if (mode === 'name' && badge.text) {
            drawTeamNameCard(ctx, { text: badge.text, color: '#ffffff', x: logoContainerX, y: logoContainerY, boxSize: logoMaxSize });
        } else {
            drawCenteredLogo(ctx, badge.logo, logoContainerX, logoContainerY, logoMaxSize);
        }
    });

    return canvas.toBuffer('image/png');
}

// ------------------------------------------------------------------------------
// Style 6: Square Badges with League (three squares)
// ------------------------------------------------------------------------------

async function generateSquareBadgesWithLeague(teamA, teamB, width, height, league, useLight, mode) {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');

    const { colorA, colorB } = adjustColors(teamA, teamB);

    if (!league || !league.logoUrl) {
        throw new Error('League logo is required for style 6');
    }

    let logoA = null, logoB = null;
    if (mode !== 'name') {
        const teamALogoUrl = useLight ? teamA.logo : await selectBestLogo(teamA, colorA);
        const teamBLogoUrl = useLight ? teamB.logo : await selectBestLogo(teamB, colorB);

        if (!teamA.logo || !teamB.logo) {
            throw new Error('Both teams must have logos');
        }

        logoA = await loadProcessedLogo(teamALogoUrl);
        logoB = await loadProcessedLogo(teamBLogoUrl);
    }

    // For white background, always prefer the default league logo
    // Only use alternate if default is not available
    const leagueLogoUrl = league.logoUrl || league.logoUrlAlt;
    if (!leagueLogoUrl) {
        throw new Error('League logo is required for style 6');
    }
    
    const leagueLogo = await loadProcessedLogo(leagueLogoUrl, { svgSupport: true });
    
    const centerX = width / 2;
    const centerY = height / 2;
    
    // Calculate badge size to ensure all 3 fit with some padding
    const availableWidth = width * LOGO.BADGE_ROW_WIDTH_SCALE; // Use 95% of width to leave padding
    const badgeSize = availableWidth / 3;
    
    const totalWidth = badgeSize * 3;
    const startX = centerX - (totalWidth / 2);
    
    // Always use white background for league logo
    const leagueBgColor = '#ffffff';
    
    const badges = [
        { logo: leagueLogo, bgColor: leagueBgColor, x: startX },
        { logo: logoA, bgColor: colorA, x: startX + badgeSize, text: teamA.fullName || teamA.name },
        { logo: logoB, bgColor: colorB, x: startX + badgeSize * 2, text: teamB.fullName || teamB.name }
    ];

    const badgeY = centerY - (badgeSize / 2);

    ctx.save();
    setShadow(ctx, 'logoDropStrong');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(startX, badgeY, badgeSize * 3, badgeSize);
    ctx.restore();

    badges.forEach(badge => {
        ctx.fillStyle = badge.bgColor;
        ctx.fillRect(badge.x, badgeY, badgeSize, badgeSize);

        const logoMaxSize = badgeSize * LOGO.BADGE_LOGO_SCALE;
        const logoContainerX = badge.x + (badgeSize - logoMaxSize) / 2;
        const logoContainerY = badgeY + (badgeSize - logoMaxSize) / 2;

        if (mode === 'name' && badge.text) {
            drawTeamNameCard(ctx, { text: badge.text, color: '#ffffff', x: logoContainerX, y: logoContainerY, boxSize: logoMaxSize });
        } else {
            drawCenteredLogo(ctx, badge.logo, logoContainerX, logoContainerY, logoMaxSize);
        }
    });

    return canvas.toBuffer('image/png');
}
