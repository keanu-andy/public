export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // CORS 头部设置
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // 处理 OPTIONS 请求（CORS 预检）
    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders });
    }

    // 健康检查端点
    if (path === '/health' && request.method === 'GET') {
      return new Response(
        JSON.stringify({ status: 'ok' }),
        {
          headers: {
            'Content-Type': 'application/json',
            ...corsHeaders
          }
        }
      );
    }

    // 翻译端点
    if (path === '/translate' && request.method === 'POST') {
      try {
        const body = await request.json();
        const { text, target } = body;

        if (!text || !target) {
          return new Response(
            JSON.stringify({ error: 'Missing required fields: text and target' }),
            {
              status: 400,
              headers: {
                'Content-Type': 'application/json',
                ...corsHeaders
              }
            }
          );
        }

        // 添加上下文到翻译文本
        const textWithContext = `the city of ${text}`;

        // 调用 Google 翻译
        const result = await translateText(textWithContext, target);

        return new Response(
          JSON.stringify(result),
          {
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          }
        );

      } catch (error) {
        return new Response(
          JSON.stringify({ error: 'Translation failed: ' + error.message }),
          {
            status: 500,
            headers: {
              'Content-Type': 'application/json',
              ...corsHeaders
            }
          }
        );
      }
    }

    // 404 处理
    return new Response(
      JSON.stringify({ error: 'Not found' }),
      {
        status: 404,
        headers: {
          'Content-Type': 'application/json',
          ...corsHeaders
        }
      }
    );
  }
};

// Google 翻译函数
async function translateText(text, targetLang) {
  try {
    // 使用 Google Translate 的免费 API 端点
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
      }
    });

    if (!response.ok) {
      throw new Error(`Translation API error: ${response.status}`);
    }

    const data = await response.json();
    
    // 解析 Google Translate 响应
    if (!data || !data[0] || !data[0][0]) {
      throw new Error('Invalid translation response');
    }

    const translatedText = data[0][0][0];
    const sourceLanguage = data[2] || 'auto';

    return {
      text: translatedText,
      src: sourceLanguage,
      dest: targetLang
    };

  } catch (error) {
    // 备用翻译方法：使用另一个免费端点
    try {
      const fallbackUrl = `https://translate.google.com/translate_a/single?client=dict-chrome-ex&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
      
      const fallbackResponse = await fetch(fallbackUrl, {
        method: 'GET',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      if (!fallbackResponse.ok) {
        throw new Error('Fallback translation failed');
      }

      const fallbackData = await fallbackResponse.json();
      
      const translatedText = fallbackData[0][0][0];
      const sourceLanguage = fallbackData[2] || 'auto';

      return {
        text: translatedText,
        src: sourceLanguage,
        dest: targetLang
      };

    } catch (fallbackError) {
      throw new Error(`Translation failed: ${error.message}`);
    }
  }
}
