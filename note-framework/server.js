const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;
// 数据存储文件路径
const DATA_FILE = path.join(__dirname, 'note_data.json');

// 中间件
app.use(cors());
app.use(bodyParser.json());

// 初始化数据文件（不存在则创建）
const initDataFile = () => {
    if (!fs.existsSync(DATA_FILE)) {
        const initData = {
            nodes: [] // 存储所有节点
        };
        fs.writeFileSync(DATA_FILE, JSON.stringify(initData, null, 2), 'utf8');
        console.log('✅ 初始化JSON数据文件成功');
    }
};

// 读取数据
const readData = () => {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(data);
};

// 写入数据
const writeData = (data) => {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2), 'utf8');
};

// 计算相似度（保留原有逻辑）
const calculateSimilarity = (a, b) => {
    if (!a || !b) return 0;
    const maxLen = Math.max(a.length, b.length);
    const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = 0; i <= a.length; i++) dp[i][0] = i;
    for (let j = 0; j <= b.length; j++) dp[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1;
            dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        }
    }
    const distance = dp[a.length][b.length];
    return 1 - (distance / maxLen);
};

// 接口1：获取所有节点
app.get('/api/nodes', (req, res) => {
    try {
        const data = readData();
        res.json({ success: true, data: data.nodes });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// 接口2：添加/更新节点
app.post('/api/node', (req, res) => {
    try {
        const { id, name, parent_name, content, command } = req.body;
        const data = readData();
        // 查找是否存在
        const index = data.nodes.findIndex(node => node.command === command);
        if (index > -1) {
            // 更新
            data.nodes[index] = { ...data.nodes[index], name, parent_name, content };
            writeData(data);
            res.json({ success: true, message: '节点更新成功' });
        } else {
            // 新增
            data.nodes.push({ id, name, parent_name, content, command });
            writeData(data);
            res.json({ success: true, message: '节点创建成功' });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// 接口3：匹配节点
app.post('/api/match', (req, res) => {
    try {
        const { command, similarityThreshold } = req.body;
        const data = readData();

        // 精确匹配
        const exactNode = data.nodes.find(node => node.command === command);
        if (exactNode) {
            return res.json({
                success: true,
                data: exactNode,
                similarity: 1,
                type: 'exact'
            });
        }

        // 相似匹配
        let bestMatch = null;
        let maxSimilarity = 0;
        data.nodes.forEach(node => {
            const sim = calculateSimilarity(command, node.command);
            if (sim > maxSimilarity && sim >= similarityThreshold) {
                maxSimilarity = sim;
                bestMatch = node;
            }
        });

        res.json({
            success: true,
            data: bestMatch,
            similarity: maxSimilarity,
            type: bestMatch ? 'similar' : 'none'
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
});

// 初始化并启动服务
initDataFile();
app.listen(PORT, () => {
    console.log(`🚀 后端服务运行在 http://localhost:${PORT}`);
    console.log(`📁 数据文件路径：${DATA_FILE}`);
});