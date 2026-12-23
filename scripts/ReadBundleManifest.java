// Read the compiled base manifest with the Android build's existing AAPT protobufs.
import com.android.aapt.Resources.XmlElement;
import com.android.aapt.Resources.XmlNode;

class ReadBundleManifest {
    static String attr(XmlElement element, String key) {
        for (var a : element.getAttributeList()) {
            if (!key.equals(a.getName())) continue;
            if (!a.getValue().isEmpty()) return a.getValue();
            var value = a.getCompiledItem().getPrim();
            if (value.hasBooleanValue()) return Boolean.toString(value.getBooleanValue());
            if (value.hasIntDecimalValue()) return Integer.toString(value.getIntDecimalValue());
        }
        return "";
    }

    public static void main(String[] args) throws Exception {
        var manifest = XmlNode.parseFrom(System.in).getElement();
        for (var key : new String[]{"package", "versionName", "versionCode"}) {
            System.out.println(attr(manifest, key));
        }
        for (var child : manifest.getChildList()) {
            var app = child.getElement();
            if (!app.getName().equals("application")) continue;
            System.out.println(attr(app, "debuggable"));
            for (var item : app.getChildList()) {
                var meta = item.getElement();
                String key = attr(meta, "name");
                if (meta.getName().equals("meta-data") && key.startsWith("expo.modules.updates.")) {
                    System.out.println(key.substring(key.lastIndexOf('.') + 1) + "=" + attr(meta, "value").replace("\n", ""));
                }
            }
        }
    }
}
