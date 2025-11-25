
import fs from 'fs';
import path from 'path';

async function testUpload() {
    try {
        // Create a minimal valid PDF buffer
        const pdfContent = `%PDF-1.7
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /Resources << >> /MediaBox [0 0 612 792] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length 21 >>
stream
BT /F1 24 Tf 100 700 Td (Hello Integration) Tj ET
endstream
endobj
xref
0 5
0000000000 65535 f 
0000000010 00000 n 
0000000060 00000 n 
0000000117 00000 n 
0000000224 00000 n 
trailer
<< /Size 5 /Root 1 0 R >>
startxref
294
%%EOF`;

        const blob = new Blob([pdfContent], { type: 'application/pdf' });
        const formData = new FormData();
        formData.append('file', blob, 'test.pdf');

        console.log('Sending POST request to http://localhost:3000/api/upload...');
        const response = await fetch('http://localhost:3000/api/upload', {
            method: 'POST',
            body: formData,
        });

        if (response.ok) {
            const data = await response.json();
            console.log('Upload successful!');
            console.log('Response:', JSON.stringify(data, null, 2));

            // Check if text was extracted
            const chunks = data.chunks || [];
            const extractedText = chunks.map((c: any) => c.content).join(' ');

            if (extractedText.includes('Hello Integration')) {
                console.log('SUCCESS: Text extracted correctly via API');
            } else {
                console.log('FAILURE: Upload worked but text missing in response');
            }
        } else {
            console.error('Upload failed with status:', response.status);
            const text = await response.text();
            console.error('Response body:', text);
        }
    } catch (error) {
        console.error('CRITICAL FAILURE:', error);
    }
}

testUpload();
