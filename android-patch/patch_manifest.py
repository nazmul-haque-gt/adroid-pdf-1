import sys
p = 'android/app/src/main/AndroidManifest.xml'
s = open(p, encoding='utf-8').read()
if 'application/pdf' in s:
    print('manifest already patched'); sys.exit(0)
filters = '''
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" android:mimeType="application/pdf" />
                <data android:scheme="file" android:mimeType="application/pdf" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" android:host="*" android:mimeType="*/*" android:pathPattern=".*\\\\.pdf" />
                <data android:scheme="file" android:host="*" android:mimeType="*/*" android:pathPattern=".*\\\\.pdf" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:mimeType="application/pdf" />
            </intent-filter>
'''
i = s.index('</activity>')
s = s[:i] + filters + '        ' + s[i:]
if 'windowSoftInputMode' not in s:
    s = s.replace('<activity', '<activity android:windowSoftInputMode="adjustResize"', 1)
open(p, 'w', encoding='utf-8').write(s)
print('manifest patched')
