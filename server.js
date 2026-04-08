const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static files from the current folder (portfolio files)
app.use(express.static(__dirname));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ensure data and uploads directories exist
const dataDir = path.join(__dirname, 'data');
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir);
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// File paths
const messagesFile = path.join(dataDir, 'messages.json');

// Initialize messages file if it doesn't exist
if (!fs.existsSync(messagesFile)) {
    fs.writeFileSync(messagesFile, JSON.stringify([]));
}

// 1. Endpoint to handle contact form messages
app.post('/api/messages', (req, res) => {
    const { name, email, message } = req.body;
    
    if (!name || !email || !message) {
        return res.status(400).json({ error: 'Name, email, and message are required' });
    }

    try {
        const messages = JSON.parse(fs.readFileSync(messagesFile));
        const newMessage = {
            id: Date.now().toString(),
            name,
            email,
            message,
            timestamp: new Date().toISOString()
        };
        messages.push(newMessage);
        fs.writeFileSync(messagesFile, JSON.stringify(messages, null, 2));
        
        res.status(201).json({ success: true, message: 'Message saved successfully', data: newMessage });
    } catch (err) {
        console.error('Error saving message:', err);
        res.status(500).json({ error: 'Failed to save message' });
    }
});

// 2. Endpoint to add/upload image by scanning a link (URL)
app.post('/api/scan-image', async (req, res) => {
    const { url } = req.body;
    
    if (!url) {
        return res.status(400).json({ error: 'Image URL is required' });
    }

    try {
        // Fetch the image
        const response = await axios({
            url,
            method: 'GET',
            responseType: 'stream'
        });

        // Determine file extension
        const contentType = response.headers['content-type'] || '';
        let ext = '.jpg';
        if (contentType.includes('png')) ext = '.png';
        if (contentType.includes('gif')) ext = '.gif';
        if (contentType.includes('webp')) ext = '.webp';
        
        const fileName = `image_${Date.now()}${ext}`;
        const filePath = path.join(uploadsDir, fileName);
        
        // Save the image
        const writer = fs.createWriteStream(filePath);
        response.data.pipe(writer);
        
        await new Promise((resolve, reject) => {
            writer.on('finish', resolve);
            writer.on('error', reject);
        });

        res.status(200).json({ 
            success: true, 
            message: 'Image scanned and saved successfully',
            imageUrl: `/uploads/${fileName}`
        });

    } catch (err) {
        console.error('Error fetching image:', err.message);
        res.status(500).json({ error: 'Failed to fetch image from the provided URL' });
    }
});

app.listen(PORT, () => {
    console.log(`\n======================================`);
    console.log(`Backend Server is running on http://localhost:${PORT}`);
    console.log(`You can now view your portfolio at http://localhost:${PORT}`);
    console.log(`======================================\n`);
});
